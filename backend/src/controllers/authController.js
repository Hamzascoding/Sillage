import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { JWT_SECRET, JWT_EXPIRES_IN } from "../config.js";
import pool, { withTransaction } from "../postgres.js";
import { notifySchool } from "../services/notify.js";
import { findSchoolByEmail } from "../services/schools.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ecole : école de l'étudiant, ou école administrée par un compte admin
// (null pour l'administration de la plateforme et les entreprises).
const toPublicUser = (user) => ({
  id: user.id,
  nom: user.nom,
  email: user.email,
  role: user.role,
  ecole: user.school_id ? { id: user.school_id, nom: user.ecole_nom } : null,
});

async function loadPublicUser(userId, db = pool) {
  const result = await db.query(
    `SELECT u.id, u.nom, u.email, u.role, u.school_id, s.nom AS ecole_nom
     FROM users u LEFT JOIN schools s ON s.id = u.school_id
     WHERE u.id = $1`,
    [userId],
  );
  return toPublicUser(result.rows[0]);
}

const signToken = (user) =>
  jwt.sign({ uid: user.id, role: user.role }, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
  });

/**
 * POST /api/auth/register : création d'un compte étudiant ou entreprise.
 * Un compte entreprise crée aussi sa fiche entreprise, visible tout de suite
 * (la plateforme peut la suspendre).
 * Un compte étudiant exige l'adresse e-mail d'une école partenaire ;
 * l'école est notifiée de l'inscription.
 */
export async function register(req, res, next) {
  try {
    const { nom, email, motDePasse, role } = req.body ?? {};

    if (typeof nom !== "string" || nom.trim().length < 2) {
      return res.status(400).json({
        message: "Le nom doit contenir au moins 2 caractères.",
      });
    }

    if (typeof email !== "string" || !EMAIL_RE.test(email.trim())) {
      return res.status(400).json({
        message: "Adresse e-mail invalide.",
      });
    }

    if (typeof motDePasse !== "string" || motDePasse.length < 8) {
      return res.status(400).json({
        message: "Le mot de passe doit contenir au moins 8 caractères.",
      });
    }

    // Seuls les comptes étudiant et entreprise sont créés publiquement.
    if (!["etudiant", "entreprise"].includes(role)) {
      return res.status(400).json({
        message: "Type de compte invalide.",
      });
    }

    const emailNorm = email.trim().toLowerCase();

    // Un étudiant s'inscrit avec l'adresse e-mail d'une école partenaire.
    let school = null;
    if (role === "etudiant") {
      school = await findSchoolByEmail(emailNorm);
      if (!school) {
        const list = await pool.query(`SELECT nom FROM schools ORDER BY nom`);
        return res.status(400).json({
          message:
            "Utilisez l’adresse e-mail fournie par votre école. Écoles partenaires : " +
            list.rows.map((r) => r.nom).join(", ") + ".",
        });
      }
    }

    const passwordHash = await bcrypt.hash(motDePasse, 10);

    const user = await withTransaction(async (client) => {
      let companyId = null;

      if (role === "entreprise") {
        const company = await client.query(
          `INSERT INTO companies (nom, email_contact, valide) VALUES ($1, $2, true) RETURNING id`,
          [nom.trim(), emailNorm],
        );
        companyId = company.rows[0].id;
      }

      const inserted = await client.query(
        `INSERT INTO users (nom, email, password_hash, role, company_id, school_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, nom, email, role, school_id`,
        [nom.trim(), emailNorm, passwordHash, role, companyId, school?.id ?? null],
      );

      if (role === "etudiant") {
        await client.query(
          `INSERT INTO student_profiles (user_id, school_id) VALUES ($1, $2)`,
          [inserted.rows[0].id, school.id],
        );
      }

      return inserted.rows[0];
    });

    if (school) {
      await notifySchool(
        school.id,
        "inscription",
        `Nouvel étudiant inscrit avec l’adresse de votre école : ${user.nom} (${user.email}).`,
        "/ecole/utilisateurs",
      );
    }

    return res.status(201).json({
      token: signToken(user),
      user: await loadPublicUser(user.id),
    });
  } catch (error) {
    // Index unique sur LOWER(email).
    if (error.code === "23505") {
      return res.status(409).json({
        message: "Un compte existe déjà avec cette adresse e-mail.",
      });
    }
    next(error);
  }
}

/** POST /api/auth/login */
export async function login(req, res, next) {
  try {
    const { email, motDePasse } = req.body ?? {};

    if (typeof email !== "string" || typeof motDePasse !== "string") {
      return res.status(401).json({
        message: "E-mail ou mot de passe incorrect.",
      });
    }

    const result = await pool.query(
      `SELECT u.id, u.nom, u.email, u.role, u.password_hash, u.actif,
              u.school_id, s.nom AS ecole_nom
       FROM users u
       LEFT JOIN schools s ON s.id = u.school_id
       WHERE LOWER(u.email) = LOWER($1)
       LIMIT 1`,
      [email.trim()],
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(motDePasse, user.password_hash))) {
      return res.status(401).json({
        message: "E-mail ou mot de passe incorrect.",
      });
    }

    if (!user.actif) {
      return res.status(403).json({
        message: "Ce compte a été désactivé. Contactez l'administration.",
      });
    }

    return res.json({
      token: signToken(user),
      user: toPublicUser(user),
    });
  } catch (error) {
    next(error);
  }
}

/** GET /api/auth/me */
export async function me(req, res, next) {
  try {
    return res.json(await loadPublicUser(req.user.id));
  } catch (error) {
    next(error);
  }
}

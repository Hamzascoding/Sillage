
// Profil étudiant (table student_profiles) et documents déposés.

import pool, { withTransaction } from '../postgres.js';
import {
  mimeFromPath, parseDataUrl, readUpload, removeUpload, saveUpload,
} from '../services/files.js';
import { NIVEAUX, optionalText, toId } from '../services/validate.js';

/** « a, b ; c » ou ['a','b'] -> ['a','b','c'] (sans doublons ni vides). */
function toList(value, max = 30) {
  const items = Array.isArray(value) ? value : String(value ?? '').split(/[,;\n]/);
  const clean = items
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim().slice(0, 60))
    .filter(Boolean);
  return [...new Set(clean)].slice(0, max);
}

async function loadProfile(userId) {
  const result = await pool.query(
    `SELECT u.id, u.nom, u.email, u.profile_picture_path,
            sp.telephone, sp.formation, sp.specialite, sp.niveau,
            sp.annee_universitaire, sp.ville, sp.description,
            sp.competences, sp.langues, sp.ecole_autre,
            s.nom AS ecole,
            d.id AS cv_id, d.nom_original AS cv_nom
     FROM users u
     LEFT JOIN student_profiles sp ON sp.user_id = u.id
     LEFT JOIN schools s ON s.id = sp.school_id
     LEFT JOIN documents d ON d.id = sp.cv_document_id
     WHERE u.id = $1`,
    [userId]
  );
  const row = result.rows[0];

  let photoDataUrl = '';
  if (row.profile_picture_path) {
    try {
      const buffer = await readUpload(row.profile_picture_path);
      photoDataUrl = `data:${mimeFromPath(row.profile_picture_path)};base64,${buffer.toString('base64')}`;
    } catch {
      photoDataUrl = '';
    }
  }

  return {
    nom: row.nom,
    email: row.email,
    telephone: row.telephone ?? '',
    ecole: row.ecole ?? row.ecole_autre ?? '',
    formation: row.formation ?? '',
    specialite: row.specialite ?? '',
    niveau: row.niveau ?? '',
    anneeUniversitaire: row.annee_universitaire ?? '',
    ville: row.ville ?? '',
    description: row.description ?? '',
    competences: row.competences ?? [],
    langues: Array.isArray(row.langues) ? row.langues : [],
    photoDataUrl,
    cv: row.cv_id ? { id: row.cv_id, nom: row.cv_nom } : null,
  };
}

/** GET /api/profile (étudiant) */
export async function getProfile(req, res, next) {
  try {
    return res.json(await loadProfile(req.user.id));
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/profile (étudiant)
 * Champs texte du profil, plus :
 *   photoDataUrl : data URL d'image ; '' supprime la photo ; absent = inchangée
 *   cvDataUrl + cvName : data URL PDF ; cvDataUrl '' supprime le CV ; absent = inchangé
 */
export async function updateProfile(req, res, next) {
  const written = [];
  try {
    const body = req.body ?? {};
    const userId = req.user.id;

    if (typeof body.nom !== 'string' || body.nom.trim().length < 2) {
      return res.status(400).json({ message: 'Le nom doit contenir au moins 2 caractères.' });
    }
    if (body.niveau && !NIVEAUX.includes(body.niveau)) {
      return res.status(400).json({ message: 'Niveau invalide.' });
    }

    let photo;
    if (typeof body.photoDataUrl === 'string' && body.photoDataUrl) {
      photo = parseDataUrl(body.photoDataUrl, 'photo');
      if (photo.error) return res.status(400).json({ message: photo.error });
    }
    let cv;
    if (typeof body.cvDataUrl === 'string' && body.cvDataUrl) {
      cv = parseDataUrl(body.cvDataUrl, 'cv');
      if (cv.error) return res.status(400).json({ message: cv.error });
    }

    // École : rattachée à un établissement connu, sinon texte libre.
    // L'école vient de l'adresse e-mail à l'inscription : elle ne change pas ici.
    const ecole = optionalText(body.ecole, 120);
    const school = req.user.schoolId
      ? { rows: [{ id: req.user.schoolId }] }
      : ecole
        ? await pool.query(`SELECT id FROM schools WHERE LOWER(nom) = LOWER($1) LIMIT 1`, [ecole])
        : { rows: [] };
    const schoolId = school.rows[0]?.id ?? null;

    const photoPath = photo ? await saveUpload(userId, photo) : undefined;
    if (photoPath) written.push(photoPath);
    const cvPath = cv ? await saveUpload(userId, cv) : undefined;
    if (cvPath) written.push(cvPath);

    const toRemove = await withTransaction(async (client) => {
      const old = await client.query(
        `SELECT u.profile_picture_path, d.id AS cv_id, d.chemin AS cv_chemin
         FROM users u
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN documents d ON d.id = sp.cv_document_id
         WHERE u.id = $1`,
        [userId]
      );
      const previous = old.rows[0];
      const obsolete = [];

      // Photo
      let picture = previous.profile_picture_path;
      if (photoPath || body.photoDataUrl === '') {
        if (picture) obsolete.push(picture);
        picture = photoPath ?? null;
      }
      await client.query(
        `UPDATE users SET nom = $1, profile_picture_path = $2, maj_le = NOW() WHERE id = $3`,
        [body.nom.trim().slice(0, 120), picture, userId]
      );

      // CV : nouvelle ligne dans documents ; l'ancienne est gardée si une
      // candidature y fait référence.
      let cvDocumentId = previous.cv_id;
      if (cvPath || body.cvDataUrl === '') {
        cvDocumentId = null;
        if (cvPath) {
          const doc = await client.query(
            `INSERT INTO documents (user_id, type, nom_original, chemin, mime_type, taille_octets)
             VALUES ($1, 'cv', $2, $3, $4, $5) RETURNING id`,
            [userId, optionalText(body.cvName, 200) ?? 'cv.pdf', cvPath, cv.mime, cv.buffer.length]
          );
          cvDocumentId = doc.rows[0].id;
        }
      }

      await client.query(
        `INSERT INTO student_profiles (
           user_id, school_id, ecole_autre, telephone, formation, specialite, niveau,
           annee_universitaire, ville, description, competences, langues, cv_document_id, maj_le
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())
         ON CONFLICT (user_id) DO UPDATE SET
           school_id = EXCLUDED.school_id, ecole_autre = EXCLUDED.ecole_autre,
           telephone = EXCLUDED.telephone, formation = EXCLUDED.formation,
           specialite = EXCLUDED.specialite, niveau = EXCLUDED.niveau,
           annee_universitaire = EXCLUDED.annee_universitaire, ville = EXCLUDED.ville,
           description = EXCLUDED.description, competences = EXCLUDED.competences,
           langues = EXCLUDED.langues, cv_document_id = EXCLUDED.cv_document_id,
           maj_le = NOW()`,
        [
          userId, schoolId, schoolId ? null : ecole,
          optionalText(body.telephone, 40), optionalText(body.formation, 120),
          optionalText(body.specialite, 120), body.niveau || null,
          optionalText(body.anneeUniversitaire, 20), optionalText(body.ville, 120),
          optionalText(body.description, 2000),
          toList(body.competences), JSON.stringify(toList(body.langues, 10)),
          cvDocumentId,
        ]
      );

      if (previous.cv_id && previous.cv_id !== cvDocumentId) {
        const used = await client.query(
          `SELECT 1 FROM applications WHERE cv_document_id = $1 LIMIT 1`,
          [previous.cv_id]
        );
        if (!used.rowCount) {
          await client.query(`DELETE FROM documents WHERE id = $1`, [previous.cv_id]);
          obsolete.push(previous.cv_chemin);
        }
      }

      return obsolete;
    });

    await Promise.all(toRemove.map(removeUpload));
    return res.json(await loadProfile(userId));
  } catch (error) {
    await Promise.all(written.map(removeUpload));
    next(error);
  }
}

/**
 * GET /api/documents/:id
 * Téléchargement d'un document : son propriétaire, l'administration,
 * ou une entreprise qui a reçu une candidature de cet étudiant.
 */
export async function downloadDocument(req, res, next) {
  try {
    const documentId = toId(req.params.id);
    if (!documentId) return res.status(404).json({ message: 'Document introuvable.' });

    const result = await pool.query(`SELECT * FROM documents WHERE id = $1`, [documentId]);
    const doc = result.rows[0];
    if (!doc) return res.status(404).json({ message: 'Document introuvable.' });

    let allowed = req.user.id === doc.user_id || req.user.role === 'admin';
    if (!allowed && req.user.role === 'entreprise') {
      const link = await pool.query(
        `SELECT 1
         FROM applications a
         JOIN offers o ON o.id = a.offer_id
         WHERE a.user_id = $1 AND o.company_id = $2 AND a.statut <> 'a_postuler'
         LIMIT 1`,
        [doc.user_id, req.user.companyId]
      );
      allowed = link.rowCount > 0;
    }
    if (!allowed) return res.status(403).json({ message: 'Accès refusé à ce document.' });

    const buffer = await readUpload(doc.chemin);
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(doc.nom_original)}`
    );
    return res.send(buffer);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ message: 'Fichier introuvable sur le serveur.' });
    }
    next(error);
  }
}

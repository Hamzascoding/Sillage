
// Administration. Deux périmètres pour le rôle admin :
//  - école (users.school_id renseigné) : ses étudiants et leurs avis ;
//  - plateforme (school_id NULL) : offres, entreprises, tous les comptes.

import pool from '../postgres.js';
import { enrichOffer } from '../services/offers.js';
import { iso, mapOffer } from '../services/mappers.js';
import { toId } from '../services/validate.js';
import { getOfferContext } from './offersController.js';
import { notifyCompany } from '../services/notify.js';

const countsBy = (rows) =>
  Object.fromEntries(rows.map((row) => [row.key, row.total]));

/**
 * GET /api/admin/stats
 * Plateforme : vue globale. École : uniquement ses étudiants
 * (comptes, candidatures, avis, placement, entreprises qui les accueillent).
 */
export async function getStats(req, res, next) {
  try {
    const schoolId = req.user.schoolId ?? null;
    // $1 = école ou NULL (plateforme).
    const students = `SELECT id FROM users WHERE role = 'etudiant' AND ($1::int IS NULL OR school_id = $1)`;
    const p = [schoolId];

    const [users, offers, applications, reviews, companies, placement, topCompanies, ecole] =
      await Promise.all([
        pool.query(
          `SELECT role AS key, COUNT(*)::int AS total FROM users
           WHERE $1::int IS NULL OR (role = 'etudiant' AND school_id = $1) GROUP BY role`, p),
        pool.query(`SELECT statut AS key, COUNT(*)::int AS total FROM offers GROUP BY statut`),
        pool.query(
          `SELECT statut AS key, COUNT(*)::int AS total FROM applications
           WHERE user_id IN (${students}) GROUP BY statut`, p),
        pool.query(
          `SELECT statut AS key, COUNT(*)::int AS total FROM reviews
           WHERE $1::int IS NULL OR user_id IN (${students}) GROUP BY statut`, p),
        pool.query(
          `SELECT COUNT(*) FILTER (WHERE valide)::int     AS validees,
                  COUNT(*) FILTER (WHERE NOT valide)::int AS en_attente
           FROM companies`
        ),
        // Étudiants avec au moins une candidature acceptée / total des étudiants.
        pool.query(
          `SELECT COUNT(*)::int AS etudiants,
                  COUNT(*) FILTER (WHERE EXISTS (
                    SELECT 1 FROM applications a
                    WHERE a.user_id = u.id AND a.statut = 'acceptee'
                  ))::int AS places
           FROM users u
           WHERE u.id IN (${students})`, p),
        pool.query(
          `SELECT c.id, c.nom,
                  COUNT(a.id) FILTER (WHERE a.statut <> 'a_postuler')::int AS candidatures,
                  COUNT(a.id) FILTER (WHERE a.statut = 'acceptee')::int    AS acceptees
           FROM companies c
           JOIN offers o ON o.company_id = c.id
           JOIN applications a ON a.offer_id = o.id AND a.user_id IN (${students})
           GROUP BY c.id
           ORDER BY acceptees DESC, candidatures DESC, c.nom
           LIMIT 5`, p),
        schoolId
          ? pool.query(`SELECT id, nom FROM schools WHERE id = $1`, [schoolId])
          : Promise.resolve({ rows: [] }),
      ]);

    const { etudiants, places } = placement.rows[0];

    return res.json({
      perimetre: schoolId ? 'ecole' : 'plateforme',
      ecole: ecole.rows[0] ?? null,
      utilisateurs: countsBy(users.rows),
      offres: countsBy(offers.rows),
      candidatures: countsBy(applications.rows),
      avis: countsBy(reviews.rows),
      entreprises: companies.rows[0],
      placement: {
        etudiants,
        places,
        taux: etudiants ? Math.round((places / etudiants) * 100) : 0,
      },
      topEntreprises: topCompanies.rows,
    });
  } catch (error) {
    next(error);
  }
}

/** GET /api/admin/offers?statut=publiee (plateforme) */
export async function listOffersForModeration(req, res, next) {
  try {
    const statut = req.query.statut || 'publiee';
    if (!['en_attente', 'publiee', 'rejetee', 'brouillon', 'archivee'].includes(statut)) {
      return res.status(400).json({ message: 'Statut invalide.' });
    }

    const result = await pool.query(
      `SELECT * FROM offers WHERE statut = $1 ORDER BY maj_le DESC, id DESC`,
      [statut]
    );
    const { ratings, companiesById } = await getOfferContext();

    return res.json(
      result.rows
        .map(mapOffer)
        .filter((offer) => companiesById[offer.companyId])
        .map((offer) => enrichOffer(offer, companiesById, ratings))
    );
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/offers/:id  { statut: publiee | rejetee }
 * Publier fixe la date de publication au jour même.
 */
export async function moderateOffer(req, res, next) {
  try {
    const offerId = toId(req.params.id);
    const statut = req.body?.statut;

    if (!offerId) return res.status(404).json({ message: 'Offre introuvable.' });
    if (!['publiee', 'rejetee'].includes(statut)) {
      return res.status(400).json({ message: 'Statut invalide (publiee ou rejetee).' });
    }

    const result = await pool.query(
      `UPDATE offers
       SET statut = $1,
           publie_le = CASE WHEN $1 = 'publiee' THEN CURRENT_DATE ELSE NULL END,
           maj_le = NOW()
       WHERE id = $2 AND statut IN ('en_attente', 'publiee', 'rejetee')
       RETURNING *`,
      [statut, offerId]
    );

    if (!result.rowCount) return res.status(404).json({ message: 'Offre introuvable.' });

    const offer = result.rows[0];
    const motif = typeof req.body?.motif === 'string' ? req.body.motif.trim().slice(0, 300) : '';
    await notifyCompany(
      offer.company_id,
      'moderation',
      statut === 'publiee'
        ? `Votre offre « ${offer.titre} » est publiée.`
        : `Votre offre « ${offer.titre} » a été refusée${motif ? ` : ${motif}` : '.'}`,
      '/espace-entreprise'
    );

    const { ratings, companiesById } = await getOfferContext();
    return res.json(enrichOffer(mapOffer(offer), companiesById, ratings));
  } catch (error) {
    next(error);
  }
}

/** GET /api/admin/companies : toutes les entreprises, validées ou non. */
export async function listAllCompanies(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT c.id, c.nom, c.secteur, c.ville, c.valide, c.cree_le,
              COUNT(o.id) FILTER (WHERE o.statut = 'publiee')::int AS nb_offres
       FROM companies c
       LEFT JOIN offers o ON o.company_id = c.id
       GROUP BY c.id
       ORDER BY c.valide, c.nom`
    );
    return res.json(
      result.rows.map((row) => ({
        id: row.id,
        nom: row.nom,
        secteur: row.secteur,
        ville: row.ville,
        valide: row.valide,
        nbOffres: row.nb_offres,
        creeLe: iso(row.cree_le),
      }))
    );
  } catch (error) {
    next(error);
  }
}

/** PATCH /api/admin/companies/:id  { valide: boolean } */
export async function validateCompany(req, res, next) {
  try {
    const companyId = toId(req.params.id);
    if (!companyId) return res.status(404).json({ message: 'Entreprise introuvable.' });
    if (typeof req.body?.valide !== 'boolean') {
      return res.status(400).json({ message: 'Le champ valide doit être un booléen.' });
    }

    const result = await pool.query(
      `UPDATE companies SET valide = $1, maj_le = NOW() WHERE id = $2 RETURNING id, nom, valide`,
      [req.body.valide, companyId]
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Entreprise introuvable.' });
    return res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/admin/users?role=
 * École : uniquement ses étudiants. Plateforme : tous les comptes.
 */
export async function listUsers(req, res, next) {
  try {
    const params = [];
    const conditions = [];
    if (req.query.role) {
      if (!['etudiant', 'entreprise', 'admin'].includes(req.query.role)) {
        return res.status(400).json({ message: 'Rôle invalide.' });
      }
      params.push(req.query.role);
      conditions.push(`u.role = $${params.length}`);
    }
    if (req.user.schoolId) {
      params.push(req.user.schoolId);
      conditions.push(`u.role = 'etudiant' AND u.school_id = $${params.length}`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await pool.query(
      `SELECT u.id, u.nom, u.email, u.role, u.actif, u.cree_le,
              c.nom AS entreprise, s.nom AS ecole
       FROM users u
       LEFT JOIN companies c ON c.id = u.company_id
       LEFT JOIN schools s ON s.id = u.school_id
       ${where}
       ORDER BY u.role, u.nom`,
      params
    );

    return res.json(
      result.rows.map((row) => ({
        id: row.id,
        nom: row.nom,
        email: row.email,
        role: row.role,
        actif: row.actif,
        entreprise: row.entreprise,
        ecole: row.ecole,
        creeLe: iso(row.cree_le),
      }))
    );
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/admin/users/:id  { actif: boolean }
 * Une école ne peut agir que sur ses propres étudiants.
 */
export async function setUserActive(req, res, next) {
  try {
    const userId = toId(req.params.id);
    if (!userId) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    if (typeof req.body?.actif !== 'boolean') {
      return res.status(400).json({ message: 'Le champ actif doit être un booléen.' });
    }
    if (userId === req.user.id) {
      return res.status(400).json({ message: 'Vous ne pouvez pas désactiver votre propre compte.' });
    }

    const result = await pool.query(
      `UPDATE users SET actif = $1, maj_le = NOW()
       WHERE id = $2
         AND ($3::int IS NULL OR (role = 'etudiant' AND school_id = $3))
       RETURNING id, nom, email, role, actif`,
      [req.body.actif, userId, req.user.schoolId ?? null]
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Utilisateur introuvable.' });
    return res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
}

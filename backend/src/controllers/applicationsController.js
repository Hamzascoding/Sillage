
import pool from '../postgres.js';
import { notifyCompany } from '../services/notify.js';

/** Prévient l'entreprise d'une nouvelle candidature envoyée. */
async function announce(applicationId, student) {
  const info = await pool.query(
    `SELECT o.company_id, o.titre FROM applications a JOIN offers o ON o.id = a.offer_id WHERE a.id = $1`,
    [applicationId]
  );
  if (info.rowCount) {
    await notifyCompany(
      info.rows[0].company_id,
      'candidature',
      `Nouvelle candidature de ${student.nom} pour « ${info.rows[0].titre} ».`,
      '/espace-entreprise/candidatures'
    );
  }
}

const STUDENT_STATUSES = ['a_postuler', 'envoyee', 'entretien'];

/**
 * Converts a PostgreSQL row into the same response shape
 * expected by the frontend (ApplicationView).
 */
function toView(row) {
  return {
    id: row.id,
    statut: row.statut,
    offreId: row.offer_id,
    titre: row.titre ?? 'Offre supprimée',
    entreprise: row.entreprise ?? '',
    ville: row.ville ?? '',
    mode: row.mode ?? '',
    echeance: row.date_limite ? String(row.date_limite).slice(0, 10) : '',
    creeLe: row.cree_le,
  };
}

/**
 * Loads one application with its offer and company details.
 */
async function getApplicationView(applicationId, userId) {
  const result = await pool.query(
    `SELECT
       a.id,
       a.statut,
       a.offer_id,
       a.cree_le,
       o.titre,
       o.ville,
       o.mode,
       o.date_limite,
       c.nom AS entreprise
     FROM applications a
     LEFT JOIN offers o ON o.id = a.offer_id
     LEFT JOIN companies c ON c.id = o.company_id
     WHERE a.id = $1
       AND a.user_id = $2
     LIMIT 1`,
    [applicationId, userId]
  );

  return result.rows[0] ? toView(result.rows[0]) : null;
}

/** GET /api/applications : candidatures de l'étudiant connecté. */
export async function listApplications(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT
         a.id,
         a.statut,
         a.offer_id,
         a.cree_le,
         o.titre,
         o.ville,
         o.mode,
         o.date_limite,
         c.nom AS entreprise
       FROM applications a
       LEFT JOIN offers o ON o.id = a.offer_id
       LEFT JOIN companies c ON c.id = o.company_id
       WHERE a.user_id = $1
       ORDER BY a.cree_le DESC, a.id DESC`,
      [req.user.id]
    );

    return res.json(result.rows.map(toView));
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/applications
 * { offerId, statut? }
 *
 * "envoyee" = candidature envoyée
 * "a_postuler" = offre enregistrée pour plus tard
 */
export async function createApplication(req, res, next) {
  try {
    const offerId = Number(req.body?.offerId);
    const statut = req.body?.statut ?? 'envoyee';

    if (!Number.isInteger(offerId) || offerId <= 0) {
      return res.status(400).json({
        message: 'Identifiant de l’offre invalide.',
      });
    }

    if (!STUDENT_STATUSES.slice(0, 2).includes(statut)) {
      return res.status(400).json({
        message: 'Statut initial invalide (a_postuler ou envoyee).',
      });
    }

    const offerResult = await pool.query(
      `SELECT id
       FROM offers
       WHERE id = $1 AND statut = 'publiee'
       LIMIT 1`,
      [offerId]
    );

    if (!offerResult.rowCount) {
      return res.status(404).json({
        message: 'Offre introuvable.',
      });
    }

    const existingResult = await pool.query(
      `SELECT id, statut
       FROM applications
       WHERE user_id = $1
         AND offer_id = $2
       LIMIT 1`,
      [req.user.id, offerId]
    );

    if (existingResult.rowCount) {
      const existing = existingResult.rows[0];

      // An offer saved for later can subsequently be submitted.
      if (existing.statut === 'a_postuler' && statut === 'envoyee') {
        await pool.query(
          `UPDATE applications
           SET statut = 'envoyee',
               cv_document_id = (SELECT cv_document_id FROM student_profiles WHERE user_id = $2),
               cree_le = NOW(),
               maj_le = NOW()
           WHERE id = $1`,
          [existing.id, req.user.id]
        );
        await announce(existing.id, req.user);

        const application = await getApplicationView(
          existing.id,
          req.user.id
        );

        return res.json(application);
      }

      return res.status(409).json({
        message: 'Cette offre figure déjà dans votre suivi.',
      });
    }

    try {
      const insertResult = await pool.query(
        `INSERT INTO applications (
           user_id,
           offer_id,
           statut,
           cv_document_id,
           cree_le,
           maj_le
         )
         VALUES (
           $1, $2, $3,
           -- Le CV du profil est joint au moment de l'envoi.
           CASE WHEN $3 = 'envoyee'
                THEN (SELECT cv_document_id FROM student_profiles WHERE user_id = $1)
           END,
           NOW(), NOW()
         )
         RETURNING id`,
        [req.user.id, offerId, statut]
      );

      if (statut === 'envoyee') {
        await announce(insertResult.rows[0].id, req.user);
      }

      const application = await getApplicationView(
        insertResult.rows[0].id,
        req.user.id
      );

      return res.status(201).json(application);
    } catch (error) {
      // Handles a duplicate created by another request at the same time.
      if (error.code === '23505') {
        return res.status(409).json({
          message: 'Cette offre figure déjà dans votre suivi.',
        });
      }

      throw error;
    }
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/applications/:id
 * { statut }
 *
 * Students can manage their own pipeline, but cannot decide
 * whether their application is accepted or refused.
 */
export async function updateApplication(req, res, next) {
  try {
    const applicationId = Number(req.params.id);
    const statut = req.body?.statut;

    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(404).json({
        message: 'Candidature introuvable.',
      });
    }

    if (!STUDENT_STATUSES.includes(statut)) {
      return res.status(400).json({
        message:
          'Statut invalide. Les étudiants peuvent choisir : a_postuler, envoyee ou entretien.',
      });
    }

    const updateResult = await pool.query(
      `UPDATE applications
       SET statut = $1,
           cv_document_id = CASE
             WHEN $1 = 'envoyee' AND statut = 'a_postuler'
             THEN (SELECT cv_document_id FROM student_profiles WHERE user_id = $3)
             ELSE cv_document_id
           END,
           maj_le = NOW()
       WHERE id = $2
         AND user_id = $3
         AND statut NOT IN ('acceptee', 'refusee')
       RETURNING id, (SELECT statut FROM applications WHERE id = $2) AS ancien`,
      [statut, applicationId, req.user.id]
    );

    if (!updateResult.rowCount) {
      const exists = await pool.query(
        `SELECT 1 FROM applications WHERE id = $1 AND user_id = $2`,
        [applicationId, req.user.id]
      );
      return exists.rowCount
        ? res.status(409).json({
            message: 'L’entreprise a déjà donné sa réponse : cette candidature ne peut plus être déplacée.',
          })
        : res.status(404).json({ message: 'Candidature introuvable.' });
    }

    if (updateResult.rows[0].ancien === 'a_postuler' && statut === 'envoyee') {
      await announce(applicationId, req.user);
    }

    const application = await getApplicationView(
      applicationId,
      req.user.id
    );

    return res.json(application);
  } catch (error) {
    next(error);
  }
}

/** DELETE /api/applications/:id */
export async function deleteApplication(req, res, next) {
  try {
    const applicationId = Number(req.params.id);

    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      return res.status(404).json({
        message: 'Candidature introuvable.',
      });
    }

    const result = await pool.query(
      `DELETE FROM applications
       WHERE id = $1
         AND user_id = $2`,
      [applicationId, req.user.id]
    );

    if (!result.rowCount) {
      return res.status(404).json({
        message: 'Candidature introuvable.',
      });
    }

    return res.status(204).end();
  } catch (error) {
    next(error);
  }
}

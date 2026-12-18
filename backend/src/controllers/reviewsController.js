
import pool from '../postgres.js';
import { iso, mapReviewNotes } from '../services/mappers.js';
import { notifySchool, notifyUser } from '../services/notify.js';
import { reviewScore } from '../services/ratings.js';
import { toId } from '../services/validate.js';

function mapReview(row) {
  const notes = mapReviewNotes(row);
  return {
    id: row.id,
    companyId: row.company_id,
    userId: row.user_id,
    auteur: row.auteur,
    contexte: row.contexte,
    notes,
    noteGlobale: reviewScore({ notes }),
    commentaire: row.commentaire,
    anonyme: row.anonyme,
    creeLe: iso(row.cree_le),
    statut: row.statut,
    verifie: row.verifie,
    entreprise: row.entreprise ?? null,
    modereLe: iso(row.modere_le),
    moderePar: row.moderateur ?? null,
    signale: row.signale,
    motifSignalement: row.motif_signalement ?? null,
    signaleLe: iso(row.signale_le),
  };
}

/**
 * Périmètre d'un compte admin : une école ne voit que les avis de ses
 * étudiants (auteur rattaché à son école) ; la plateforme voit tout.
 * Retourne un fragment SQL sur l'alias r, avec $n = req.user.schoolId.
 */
function schoolScope(req, params) {
  if (!req.user?.schoolId) return 'TRUE';
  params.push(req.user.schoolId);
  return `EXISTS (SELECT 1 FROM users au WHERE au.id = r.user_id AND au.school_id = $${params.length})`;
}

const LIST_FILTERS = {
  en_attente: `r.statut = 'en_attente'`,
  signale: `r.signale AND r.statut = 'publie'`,
  publie: `r.statut = 'publie'`,
  rejete: `r.statut = 'rejete'`,
};

/**
 * GET /api/reviews?statut=en_attente|signale|publie|rejete (admin)
 * Une école ne voit que les avis de ses propres étudiants.
 * « signale » : avis publiés signalés par un utilisateur.
 */
export async function listReviews(req, res, next) {
  try {
    const statut = req.query.statut || 'en_attente';
    const where = LIST_FILTERS[statut];

    if (!where) {
      return res.status(400).json({
        message: 'Statut invalide (en_attente, signale, publie ou rejete).',
      });
    }

    const params = [];
    const scope = schoolScope(req, params);
    const result = await pool.query(
      `SELECT r.*, c.nom AS entreprise, m.nom AS moderateur
       FROM reviews r
       LEFT JOIN companies c ON c.id = r.company_id
       LEFT JOIN users m ON m.id = r.modere_par
       WHERE ${where} AND ${scope}
       ORDER BY COALESCE(r.signale_le, r.modere_le, r.cree_le) DESC, r.id DESC
       LIMIT 200`,
      params
    );
    return res.json(result.rows.map(mapReview));
  } catch (error) {
    next(error);
  }
}

/** GET /api/reviews/compteurs (admin) */
export async function reviewCounts(req, res, next) {
  try {
    const params = [];
    const scope = schoolScope(req, params);
    const counts = await pool.query(
      `SELECT COUNT(*) FILTER (WHERE r.statut = 'en_attente')::int          AS en_attente,
              COUNT(*) FILTER (WHERE r.signale AND r.statut = 'publie')::int AS signale,
              COUNT(*) FILTER (WHERE r.statut = 'publie')::int              AS publie,
              COUNT(*) FILTER (WHERE r.statut = 'rejete')::int              AS rejete
       FROM reviews r
       WHERE ${scope}`,
      params
    );
    return res.json(counts.rows[0]);
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/reviews/:id { statut: 'publie' | 'rejete' } (admin)
 * La décision efface aussi un éventuel signalement.
 */
export async function moderateReview(req, res, next) {
  try {
    const reviewId = toId(req.params.id);
    const statut = req.body?.statut;

    if (!reviewId) {
      return res.status(404).json({ message: 'Avis introuvable.' });
    }

    if (!['publie', 'rejete'].includes(statut)) {
      return res.status(400).json({
        message: 'Statut invalide (publie ou rejete).',
      });
    }

    const params = [statut, reviewId, req.user.id];
    const scope = schoolScope(req, params);
    const result = await pool.query(
      `UPDATE reviews r
       SET statut = $1,
           modere_par = $3,
           modere_le = NOW(),
           signale = false
       FROM companies c
       WHERE r.id = $2 AND c.id = r.company_id AND ${scope}
       RETURNING r.*, c.nom AS entreprise`,
      params
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'Avis introuvable.' });
    }

    const review = result.rows[0];
    if (review.user_id) {
      await notifyUser(
        review.user_id,
        'avis',
        statut === 'publie'
          ? `Votre avis sur ${review.entreprise} est publié. Merci pour la promotion suivante !`
          : `Votre avis sur ${review.entreprise} n’a pas été publié (règles de modération).`,
        `/entreprises/${review.company_id}`
      );
    }

    return res.json(mapReview({ ...review, moderateur: req.user.nom }));
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/reviews/:id/signaler { motif }  (utilisateur connecté)
 * L'avis reste visible ; l'école décide.
 */
export async function reportReview(req, res, next) {
  try {
    const reviewId = toId(req.params.id);
    const motif = typeof req.body?.motif === 'string' ? req.body.motif.trim() : '';

    if (!reviewId) return res.status(404).json({ message: 'Avis introuvable.' });
    if (motif.length < 5 || motif.length > 300) {
      return res.status(400).json({ message: 'Expliquez le problème (5 à 300 caractères).' });
    }

    const result = await pool.query(
      `UPDATE reviews r
       SET signale = true, motif_signalement = $2, signale_par = $3, signale_le = NOW()
       FROM companies c
       WHERE r.id = $1 AND r.statut = 'publie' AND c.id = r.company_id
       RETURNING c.nom AS entreprise,
                 (SELECT school_id FROM users WHERE id = r.user_id) AS school_id`,
      [reviewId, motif, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Avis introuvable.' });

    // L'école de l'auteur décide du sort de l'avis.
    await notifySchool(
      result.rows[0].school_id,
      'moderation',
      `Un avis d’un de vos étudiants a été signalé (${result.rows[0].entreprise}).`,
      '/ecole/avis?onglet=signale'
    );
    return res.json({ message: 'Merci. L’équipe de l’école va examiner cet avis.' });
  } catch (error) {
    next(error);
  }
}

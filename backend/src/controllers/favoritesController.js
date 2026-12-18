
// Favoris de l'étudiant (table favorites).

import pool from '../postgres.js';
import { toId } from '../services/validate.js';

/** GET /api/favorites : identifiants des offres favorites, les plus récentes d'abord. */
export async function listFavorites(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT f.offer_id
       FROM favorites f
       JOIN offers o ON o.id = f.offer_id
       WHERE f.user_id = $1 AND o.statut = 'publiee'
       ORDER BY f.cree_le DESC`,
      [req.user.id]
    );
    return res.json(result.rows.map((row) => row.offer_id));
  } catch (error) {
    next(error);
  }
}

/** PUT /api/favorites/:offerId : ajoute (idempotent). */
export async function addFavorite(req, res, next) {
  try {
    const offerId = toId(req.params.offerId);
    if (!offerId) return res.status(404).json({ message: 'Offre introuvable.' });

    const offer = await pool.query(
      `SELECT 1 FROM offers WHERE id = $1 AND statut = 'publiee'`,
      [offerId]
    );
    if (!offer.rowCount) return res.status(404).json({ message: 'Offre introuvable.' });

    await pool.query(
      `INSERT INTO favorites (user_id, offer_id) VALUES ($1, $2)
       ON CONFLICT (user_id, offer_id) DO NOTHING`,
      [req.user.id, offerId]
    );
    return res.status(204).end();
  } catch (error) {
    next(error);
  }
}

/** DELETE /api/favorites/:offerId : retire (idempotent). */
export async function removeFavorite(req, res, next) {
  try {
    const offerId = toId(req.params.offerId);
    if (!offerId) return res.status(404).json({ message: 'Offre introuvable.' });

    await pool.query(
      `DELETE FROM favorites WHERE user_id = $1 AND offer_id = $2`,
      [req.user.id, offerId]
    );
    return res.status(204).end();
  } catch (error) {
    next(error);
  }
}


// Alertes de recherche de l'étudiant. Une alerte enregistre des filtres
// (mêmes clés que GET /api/offers). Les offres correspondantes publiées
// après la création de l'alerte sont comptées comme « nouvelles ».

import pool from '../postgres.js';
import { filterOffers } from '../services/offers.js';
import { iso, publicOffer } from '../services/mappers.js';
import { MODES, NIVEAUX, toId } from '../services/validate.js';
import { getOfferContext } from './offersController.js';
import { enrichOffer } from '../services/offers.js';

const ALLOWED_KEYS = ['q', 'niveau', 'mode', 'remunere', 'noteMin'];

function cleanCriteria(input) {
  const criteres = {};
  if (!input || typeof input !== 'object') return criteres;
  if (typeof input.q === 'string' && input.q.trim()) criteres.q = input.q.trim().slice(0, 80);
  if (NIVEAUX.includes(input.niveau)) criteres.niveau = input.niveau;
  if (MODES.includes(input.mode)) criteres.mode = input.mode;
  if (input.remunere === true || input.remunere === 'true') criteres.remunere = true;
  const noteMin = Number(input.noteMin);
  if (noteMin >= 1 && noteMin <= 5) criteres.noteMin = noteMin;
  return criteres;
}

async function publishedOffers() {
  const result = await pool.query(`SELECT * FROM offers WHERE statut = 'publiee'`);
  const { ratings, companiesById } = await getOfferContext();
  return result.rows
    .map(publicOffer)
    .filter((offer) => companiesById[offer.companyId])
    .map((offer) => enrichOffer(offer, companiesById, ratings));
}

function withMatches(alert, offers) {
  const criteres = alert.criteres ?? {};
  const matches = filterOffers(offers, { ...criteres, tri: 'recent' });
  const since = iso(alert.cree_le).slice(0, 10);
  return {
    id: alert.id,
    nom: alert.nom,
    criteres,
    active: alert.active,
    creeLe: iso(alert.cree_le),
    nbOffres: matches.length,
    nbNouvelles: matches.filter((offer) => offer.publieLe >= since).length,
    apercu: matches.slice(0, 3).map(({ id, titre, entreprise }) => ({ id, titre, entreprise: entreprise.nom })),
  };
}

/** GET /api/alerts */
export async function listAlerts(req, res, next) {
  try {
    const [alerts, offers] = await Promise.all([
      pool.query(`SELECT * FROM alerts WHERE user_id = $1 ORDER BY cree_le DESC`, [req.user.id]),
      publishedOffers(),
    ]);
    return res.json(alerts.rows.map((alert) => withMatches(alert, offers)));
  } catch (error) {
    next(error);
  }
}

/** POST /api/alerts { nom, criteres } */
export async function createAlert(req, res, next) {
  try {
    const nom = typeof req.body?.nom === 'string' ? req.body.nom.trim().slice(0, 80) : '';
    if (nom.length < 2) {
      return res.status(400).json({ message: 'Donnez un nom à votre alerte (2 caractères minimum).' });
    }
    const criteres = cleanCriteria(req.body?.criteres);
    if (!Object.keys(criteres).length) {
      return res.status(400).json({ message: 'Choisissez au moins un critère.' });
    }
    const count = await pool.query(`SELECT COUNT(*)::int AS n FROM alerts WHERE user_id = $1`, [req.user.id]);
    if (count.rows[0].n >= 10) {
      return res.status(400).json({ message: 'Vous avez déjà 10 alertes : supprimez-en une.' });
    }

    const result = await pool.query(
      `INSERT INTO alerts (user_id, nom, criteres) VALUES ($1, $2, $3) RETURNING *`,
      [req.user.id, nom, JSON.stringify(criteres)]
    );
    return res.status(201).json(withMatches(result.rows[0], await publishedOffers()));
  } catch (error) {
    next(error);
  }
}

/** PATCH /api/alerts/:id { active } */
export async function toggleAlert(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id || typeof req.body?.active !== 'boolean') {
      return res.status(400).json({ message: 'Requête invalide.' });
    }
    const result = await pool.query(
      `UPDATE alerts SET active = $1 WHERE id = $2 AND user_id = $3 RETURNING *`,
      [req.body.active, id, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Alerte introuvable.' });
    return res.json(withMatches(result.rows[0], await publishedOffers()));
  } catch (error) {
    next(error);
  }
}

/** DELETE /api/alerts/:id */
export async function deleteAlert(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ message: 'Alerte introuvable.' });
    await pool.query(`DELETE FROM alerts WHERE id = $1 AND user_id = $2`, [id, req.user.id]);
    return res.status(204).end();
  } catch (error) {
    next(error);
  }
}

export { ALLOWED_KEYS };

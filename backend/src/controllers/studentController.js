
// Fonctions de l'espace étudiant : avis à déposer, recommandations.

import pool from '../postgres.js';
import { enrichOffer } from '../services/offers.js';
import { publicOffer } from '../services/mappers.js';
import { normalize } from '../services/text.js';
import { getOfferContext } from './offersController.js';

/**
 * GET /api/me/avis-a-deposer
 * Entreprises où l'étudiant a une candidature acceptée et n'a pas encore laissé d'avis.
 */
export async function reviewableCompanies(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT DISTINCT c.id, c.nom, c.secteur, c.ville
       FROM applications a
       JOIN offers o ON o.id = a.offer_id
       JOIN companies c ON c.id = o.company_id
       WHERE a.user_id = $1
         AND a.statut = 'acceptee'
         AND NOT EXISTS (
           SELECT 1 FROM reviews r WHERE r.user_id = $1 AND r.company_id = c.id
         )
       ORDER BY c.nom`,
      [req.user.id]
    );
    return res.json(result.rows);
  } catch (error) {
    next(error);
  }
}

/** Score simple : compétences trouvées dans l'offre, niveau, ville. */
export function scoreOffer(offer, profile) {
  const text = normalize(
    [offer.titre, offer.description, ...offer.missions, ...offer.profil, offer.entreprise.secteur].join(' ')
  );
  const matched = (profile.competences ?? []).filter((skill) => {
    const term = normalize(skill);
    return term.length >= 2 && new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(text);
  });

  let score = matched.length * 3;
  const reasons = [];
  if (matched.length) reasons.push(`Compétences : ${matched.join(', ')}`);
  if (profile.niveau && offer.niveau === profile.niveau) {
    score += 4;
    reasons.push(`Niveau ${offer.niveau}`);
  }
  if (profile.ville && normalize(offer.ville) === normalize(profile.ville)) {
    score += 1;
    reasons.push(`À ${offer.ville}`);
  }
  if (offer.entreprise.note !== null && offer.entreprise.note >= 4) score += 1;
  return { score, reasons };
}

/**
 * GET /api/me/recommandations
 * Offres publiées, non encore suivies, classées selon le profil.
 */
export async function recommendations(req, res, next) {
  try {
    const [profileResult, offersResult, appliedResult] = await Promise.all([
      pool.query(`SELECT competences, niveau, ville FROM student_profiles WHERE user_id = $1`, [req.user.id]),
      pool.query(`SELECT * FROM offers WHERE statut = 'publiee' AND (date_limite IS NULL OR date_limite >= CURRENT_DATE)`),
      pool.query(`SELECT offer_id FROM applications WHERE user_id = $1`, [req.user.id]),
    ]);

    const profile = profileResult.rows[0] ?? {};
    const applied = new Set(appliedResult.rows.map((row) => row.offer_id));
    const { ratings, companiesById } = await getOfferContext();

    const ranked = offersResult.rows
      .map(publicOffer)
      .filter((offer) => companiesById[offer.companyId] && !applied.has(offer.id))
      .map((offer) => enrichOffer(offer, companiesById, ratings))
      .map((offer) => ({ offer, ...scoreOffer(offer, profile) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score || a.offer.dateLimite.localeCompare(b.offer.dateLimite))
      .slice(0, 6);

    return res.json({
      profilComplet: Boolean(profile.competences?.length && profile.niveau),
      items: ranked.map(({ offer, score, reasons }) => ({ ...offer, score, raisons: reasons })),
    });
  } catch (error) {
    next(error);
  }
}

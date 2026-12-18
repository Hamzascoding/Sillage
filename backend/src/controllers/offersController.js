
import pool from '../postgres.js';
import { enrichOffer, filterOffers, paginate } from '../services/offers.js';
import { ratingsByCompany } from '../services/ratings.js';
import { mapOffer, mapReviewNotes, publicOffer } from '../services/mappers.js';
import { toId, validateOfferInput } from '../services/validate.js';

function mapCompany(row) {
  return {
    id: row.id,
    nom: row.nom,
    secteur: row.secteur,
    ville: row.ville,
  };
}

export async function getOfferContext() {
  const [companiesResult, reviewsResult] = await Promise.all([
    pool.query(
      `SELECT id, nom, secteur, ville
       FROM companies`
    ),
    pool.query(
      `SELECT company_id, statut,
              note_encadrement, note_missions,
              note_apprentissage, note_ambiance,
              note_gratification
       FROM reviews
       WHERE statut = 'publie' AND company_id IS NOT NULL`
    ),
  ]);

  const companies = companiesResult.rows.map(mapCompany);

  const reviews = reviewsResult.rows.map((row) => ({
    companyId: row.company_id,
    statut: row.statut,
    notes: mapReviewNotes(row),
  }));

  return {
    ratings: ratingsByCompany(companies, reviews),
    companiesById: Object.fromEntries(
      companies.map((company) => [company.id, company])
    ),
  };
}

/** GET /api/offers : offres publiées (filtres, tri, pagination). */
export async function listOffers(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT *
       FROM offers
       WHERE statut = 'publiee'
       ORDER BY publie_le DESC, id DESC`
    );

    const offers = result.rows.map(publicOffer);
    const { ratings, companiesById } = await getOfferContext();

    const enriched = offers
      .filter((offer) => companiesById[offer.companyId])
      .map((offer) => enrichOffer(offer, companiesById, ratings));

    return res.json(
      paginate(
        filterOffers(enriched, req.query),
        req.query.page,
        req.query.limit
      )
    );
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/offers/:id
 * Une offre publiée est publique. Une offre non publiée reste visible
 * pour l'entreprise qui l'a créée et pour l'administration.
 */
export async function getOffer(req, res, next) {
  try {
    const offerId = toId(req.params.id);
    if (!offerId) {
      return res.status(404).json({ message: 'Offre introuvable.' });
    }

    const result = await pool.query(
      `SELECT * FROM offers WHERE id = $1 LIMIT 1`,
      [offerId]
    );
    const row = result.rows[0];

    const canSeeUnpublished =
      req.user?.role === 'admin' ||
      (req.user?.role === 'entreprise' && row?.company_id === req.user.companyId);

    if (!row || (row.statut !== 'publiee' && !canSeeUnpublished)) {
      return res.status(404).json({ message: 'Offre introuvable.' });
    }

    const offer = canSeeUnpublished ? mapOffer(row) : publicOffer(row);
    const { ratings, companiesById } = await getOfferContext();

    if (!companiesById[offer.companyId]) {
      return res.status(404).json({ message: 'Entreprise introuvable.' });
    }

    return res.json(enrichOffer(offer, companiesById, ratings));
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/offers  (entreprise)
 * Corps : champs de l'offre + brouillon? (boolean).
 * L'offre est enregistrée en brouillon, ou publiée immédiatement.
 * L'administration de la plateforme peut la retirer (statut rejetee).
 */
export async function createOffer(req, res, next) {
  try {
    const companyId = req.user.companyId;
    if (!companyId) {
      return res.status(403).json({
        message: 'Aucune entreprise associée à ce compte.',
      });
    }

    const { error, value } = validateOfferInput(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const statut = req.body?.brouillon === true ? 'brouillon' : 'publiee';

    const insertResult = await pool.query(
      `INSERT INTO offers (
         company_id, titre, type, niveau, mode, ville, duree_semaines,
         remunere, statut, date_limite, description, missions, profil, publie_le
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13,
               CASE WHEN $9 = 'publiee' THEN CURRENT_DATE ELSE NULL END)
       RETURNING *`,
      [
        companyId, value.titre, value.type, value.niveau, value.mode,
        value.ville, value.dureeSemaines, value.remunere, statut,
        value.dateLimite, value.description, value.missions, value.profil,
      ]
    );

    const { ratings, companiesById } = await getOfferContext();

    return res.status(201).json(
      enrichOffer(mapOffer(insertResult.rows[0]), companiesById, ratings)
    );
  } catch (error) {
    next(error);
  }
}

/**
 * PUT /api/offers/:id  (entreprise propriétaire)
 * L'offre modifiée reste (ou devient) publiée ; brouillon: true la retire
 * du site. Une offre retirée par l'administration reste retirée.
 */
export async function updateOffer(req, res, next) {
  try {
    const offerId = toId(req.params.id);
    if (!offerId) {
      return res.status(404).json({ message: 'Offre introuvable.' });
    }

    const { error, value } = validateOfferInput(req.body);
    if (error) {
      return res.status(400).json({ message: error });
    }

    const statut = req.body?.brouillon === true ? 'brouillon' : 'publiee';

    const result = await pool.query(
      `UPDATE offers
       SET titre = $1, type = $2, niveau = $3, mode = $4, ville = $5,
           duree_semaines = $6, remunere = $7, date_limite = $8,
           description = $9, missions = $10, profil = $11,
           statut = CASE WHEN statut = 'rejetee' THEN 'rejetee' ELSE $12 END,
           publie_le = CASE
             WHEN statut = 'rejetee' OR $12 <> 'publiee' THEN publie_le
             ELSE COALESCE(publie_le, CURRENT_DATE)
           END,
           maj_le = NOW()
       WHERE id = $13
         AND company_id = $14
         AND statut <> 'archivee'
       RETURNING *`,
      [
        value.titre, value.type, value.niveau, value.mode, value.ville,
        value.dureeSemaines, value.remunere, value.dateLimite,
        value.description, value.missions, value.profil,
        statut, offerId, req.user.companyId,
      ]
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'Offre introuvable.' });
    }

    const { ratings, companiesById } = await getOfferContext();
    return res.json(enrichOffer(mapOffer(result.rows[0]), companiesById, ratings));
  } catch (error) {
    next(error);
  }
}

/**
 * DELETE /api/offers/:id  (entreprise propriétaire)
 * Archive l'offre : elle disparaît du site mais les candidatures
 * et l'historique des étudiants sont conservés.
 */
export async function archiveOffer(req, res, next) {
  try {
    const offerId = toId(req.params.id);
    if (!offerId) {
      return res.status(404).json({ message: 'Offre introuvable.' });
    }

    const result = await pool.query(
      `UPDATE offers
       SET statut = 'archivee', maj_le = NOW()
       WHERE id = $1 AND company_id = $2
       RETURNING id`,
      [offerId, req.user.companyId]
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'Offre introuvable.' });
    }

    return res.status(204).end();
  } catch (error) {
    next(error);
  }
}


import pool from '../postgres.js';
import { enrichOffer } from '../services/offers.js';
import { CRITERES, ratingsByCompany, reviewScore } from '../services/ratings.js';
import { displayName } from '../services/text.js';
import { publicOffer } from '../services/mappers.js';
import { toId } from '../services/validate.js';
import { notifySchool } from '../services/notify.js';

const summary = (company, rating, offersCount) => ({
  id: company.id,
  nom: company.nom,
  secteur: company.secteur,
  ville: company.ville,
  note: rating.note,
  nbAvis: rating.count,
  nbOffres: offersCount,
});

function mapCompany(row) {
  return {
    id: row.id,
    nom: row.nom,
    secteur: row.secteur,
    ville: row.ville,
    taille: row.taille,
    description: row.description,
    siteWeb: row.site_web,
    linkedinUrl: row.linkedin_url,
  };
}

function mapReview(row) {
  return {
    id: row.id,
    companyId: row.company_id,
    userId: row.user_id,
    auteur: row.auteur,
    contexte: row.contexte ?? '',
    notes: {
      encadrement: Number(row.note_encadrement),
      missions: Number(row.note_missions),
      apprentissage: Number(row.note_apprentissage),
      ambiance: Number(row.note_ambiance),
      gratification: Number(row.note_gratification),
    },
    commentaire: row.commentaire,
    creeLe: row.cree_le instanceof Date
      ? row.cree_le.toISOString()
      : new Date(row.cree_le).toISOString(),
    statut: row.statut,
    verifie: row.verifie,
  };
}

async function getCompanyContext() {
  const [companiesResult, reviewsResult] = await Promise.all([
    pool.query(
      `SELECT id, nom, secteur, ville, taille, description, site_web, linkedin_url
       FROM companies`
    ),
    pool.query(
      `SELECT id, company_id, user_id, auteur, contexte,
              note_encadrement, note_missions,
              note_apprentissage, note_ambiance,
              note_gratification, commentaire,
              anonyme, statut, verifie, cree_le
       FROM reviews
       WHERE company_id IS NOT NULL`
    ),
  ]);

  const companies = companiesResult.rows.map(mapCompany);
  const reviews = reviewsResult.rows.map(mapReview);

  const ratings = ratingsByCompany(companies, reviews);

  return {
    companies,
    reviews,
    ratings,
    companiesById: Object.fromEntries(
      companies.map((company) => [company.id, company])
    ),
  };
}

/** GET /api/companies */
export async function listCompanies(req, res, next) {
  try {
    const { companies, ratings } = await getCompanyContext();
    const validated = await pool.query(`SELECT id FROM companies WHERE valide`);
    const visible = new Set(validated.rows.map((row) => row.id));

    const offersResult = await pool.query(
      `SELECT company_id, COUNT(*)::int AS total
       FROM offers
       WHERE statut = 'publiee'
       GROUP BY company_id`
    );

    const offersCountByCompany = Object.fromEntries(
      offersResult.rows.map((row) => [row.company_id, row.total])
    );

    return res.json(
      companies.filter((company) => visible.has(company.id)).map((company) =>
        summary(
          company,
          ratings[company.id],
          offersCountByCompany[company.id] ?? 0
        )
      )
    );
  } catch (error) {
    next(error);
  }
}

/** GET /api/companies/:id */
export async function getCompany(req, res, next) {
  try {
    const companyId = toId(req.params.id);

    if (!companyId) {
      return res.status(404).json({
        message: 'Entreprise introuvable.',
      });
    }

    const context = await getCompanyContext();
    const company = context.companiesById[companyId];

    if (!company) {
      return res.status(404).json({
        message: 'Entreprise introuvable.',
      });
    }

    const [offersResult, acceptedResult, existingReviewResult] =
      await Promise.all([
        pool.query(
          `SELECT *
           FROM offers
           WHERE company_id = $1 AND statut = 'publiee'
           ORDER BY publie_le DESC, id DESC`,
          [companyId]
        ),

        req.user?.role === 'etudiant'
          ? pool.query(
              `SELECT 1
               FROM applications a
               INNER JOIN offers o ON o.id = a.offer_id
               WHERE a.user_id = $1
                 AND o.company_id = $2
                 AND a.statut = 'acceptee'
               LIMIT 1`,
              [req.user.id, companyId]
            )
          : Promise.resolve({ rows: [] }),

        req.user?.role === 'etudiant'
          ? pool.query(
              `SELECT 1
               FROM reviews
               WHERE user_id = $1
                 AND company_id = $2
               LIMIT 1`,
              [req.user.id, companyId]
            )
          : Promise.resolve({ rows: [] }),
      ]);

    const offers = offersResult.rows.map(publicOffer);

    const enrichedOffers = offers.map((offer) =>
      enrichOffer(
        offer,
        context.companiesById,
        context.ratings
      )
    );

    const avis = context.reviews
      .filter(
        (review) =>
          review.companyId === companyId &&
          review.statut === 'publie'
      )
      .sort((a, b) => b.creeLe.localeCompare(a.creeLe))
      .map((review) => ({
        id: review.id,
        auteur: review.auteur,
        contexte: review.contexte,
        notes: review.notes,
        noteGlobale: reviewScore(review),
        commentaire: review.commentaire,
        creeLe: review.creeLe,
        verifie: review.verifie,
      }));

    const peutDeposerAvis =
      req.user?.role === 'etudiant' &&
      acceptedResult.rows.length > 0 &&
      existingReviewResult.rows.length === 0;

    return res.json({
      ...summary(company, context.ratings[companyId], offers.length),
      taille: company.taille,
      description: company.description,
      siteWeb: company.siteWeb,
      linkedinUrl: company.linkedinUrl,
      criteres: context.ratings[companyId].criteres,
      offres: enrichedOffers,
      avis,
      peutDeposerAvis,
    });
  } catch (error) {
    next(error);
  }
}

/** POST /api/companies/:id/reviews */
export async function addReview(req, res, next) {
  try {
    const companyId = toId(req.params.id);

    if (!companyId) {
      return res.status(404).json({
        message: 'Entreprise introuvable.',
      });
    }

    const companyResult = await pool.query(
      `SELECT id
       FROM companies
       WHERE id = $1
       LIMIT 1`,
      [companyId]
    );

    if (!companyResult.rows.length) {
      return res.status(404).json({
        message: 'Entreprise introuvable.',
      });
    }

    const { notes, commentaire, contexte } = req.body ?? {};

    const notesOk =
      notes &&
      CRITERES.every(
        (criterion) =>
          Number.isInteger(notes[criterion]) &&
          notes[criterion] >= 1 &&
          notes[criterion] <= 5
      );

    if (!notesOk) {
      return res.status(400).json({
        message: 'Chaque critère doit être noté de 1 à 5.',
      });
    }

    if (
      typeof commentaire !== 'string' ||
      commentaire.trim().length < 20 ||
      commentaire.trim().length > 600
    ) {
      return res.status(400).json({
        message: 'Le commentaire doit contenir entre 20 et 600 caractères.',
      });
    }

    const acceptedResult = await pool.query(
      `SELECT a.id
       FROM applications a
       INNER JOIN offers o ON o.id = a.offer_id
       WHERE a.user_id = $1
         AND o.company_id = $2
         AND a.statut = 'acceptee'
       ORDER BY a.maj_le DESC
       LIMIT 1`,
      [req.user.id, companyId]
    );

    if (!acceptedResult.rows.length) {
      return res.status(403).json({
        message:
          'Seuls les étudiants dont une candidature a été acceptée chez cette entreprise peuvent déposer un avis.',
      });
    }

    const existingReviewResult = await pool.query(
      `SELECT 1
       FROM reviews
       WHERE user_id = $1
         AND company_id = $2
       LIMIT 1`,
      [req.user.id, companyId]
    );

    if (existingReviewResult.rows.length) {
      return res.status(409).json({
        message: 'Vous avez déjà déposé un avis pour cette entreprise.',
      });
    }

    await pool.query(
      `INSERT INTO reviews (
         application_id,
         company_id,
         user_id,
         auteur,
         contexte,
         note_encadrement,
         note_missions,
         note_apprentissage,
         note_ambiance,
         note_gratification,
         commentaire,
         anonyme,
         statut,
         verifie,
         cree_le
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, FALSE, 'en_attente', TRUE, CURRENT_TIMESTAMP)`,
      [
        acceptedResult.rows[0].id,
        companyId,
        req.user.id,
        displayName(req.user.nom),
        typeof contexte === 'string' ? contexte.trim().slice(0, 80) : '',
        notes.encadrement,
        notes.missions,
        notes.apprentissage,
        notes.ambiance,
        notes.gratification,
        commentaire.trim(),
      ]
    );

    await notifySchool(req.user.schoolId, 'moderation', `Nouvel avis de ${req.user.nom} en attente de modération.`, '/ecole/avis');

    return res.status(201).json({
      message: 'Merci ! Votre avis sera publié après modération.',
    });
  } catch (error) {
    // In case a unique constraint also protects the user/company pair.
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'Vous avez déjà déposé un avis pour cette entreprise.',
      });
    }

    next(error);
  }
}

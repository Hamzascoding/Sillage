
// Espace entreprise : fiche de l'entreprise, ses offres (tous statuts)
// et les candidatures reçues.

import pool from '../postgres.js';
import { iso, mapOffer } from '../services/mappers.js';
import { optionalText, toId } from '../services/validate.js';
import { notifyUser } from '../services/notify.js';

const STATUS_MESSAGES = {
  entretien: (titre, entreprise) => `${entreprise} vous propose un entretien pour « ${titre} ».`,
  acceptee: (titre, entreprise) => `Félicitations ! ${entreprise} a accepté votre candidature « ${titre} ».`,
  refusee: (titre, entreprise) => `${entreprise} n’a pas retenu votre candidature « ${titre} ».`,
};

// Statuts que l'entreprise peut attribuer à une candidature reçue.
const COMPANY_STATUSES = ['entretien', 'acceptee', 'refusee'];

const APPLICANT_SELECT = `
  SELECT a.id, a.statut, a.cree_le, a.maj_le, a.offer_id, a.user_id,
         COALESCE(a.cv_document_id, sp.cv_document_id) AS cv_document_id,
         o.titre,
         u.nom, u.email,
         s.nom AS ecole, sp.ecole_autre, sp.formation, sp.specialite,
         sp.niveau, sp.ville, sp.competences
  FROM applications a
  JOIN offers o ON o.id = a.offer_id
  JOIN users u ON u.id = a.user_id
  LEFT JOIN student_profiles sp ON sp.user_id = u.id
  LEFT JOIN schools s ON s.id = sp.school_id`;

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
    emailContact: row.email_contact,
    valide: row.valide,
  };
}

function mapApplicant(row) {
  return {
    id: row.id,
    statut: row.statut,
    creeLe: iso(row.cree_le),
    majLe: iso(row.maj_le),
    offre: { id: row.offer_id, titre: row.titre },
    etudiant: {
      id: row.user_id,
      nom: row.nom,
      email: row.email,
      ecole: row.ecole ?? row.ecole_autre ?? null,
      formation: row.formation ?? null,
      specialite: row.specialite ?? null,
      niveau: row.niveau ?? null,
      ville: row.ville ?? null,
      competences: row.competences ?? [],
      cvDocumentId: row.cv_document_id ?? null,
    },
  };
}

/** GET /api/company */
export async function getMyCompany(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT * FROM companies WHERE id = $1`,
      [req.user.companyId]
    );
    if (!result.rowCount) {
      return res.status(404).json({ message: 'Entreprise introuvable.' });
    }
    return res.json(mapCompany(result.rows[0]));
  } catch (error) {
    next(error);
  }
}

/** PUT /api/company : mise à jour de la fiche entreprise. */
export async function updateMyCompany(req, res, next) {
  try {
    const body = req.body ?? {};
    if (typeof body.nom !== 'string' || body.nom.trim().length < 2) {
      return res.status(400).json({
        message: 'Le nom de l’entreprise doit contenir au moins 2 caractères.',
      });
    }

    const result = await pool.query(
      `UPDATE companies
       SET nom = $1, secteur = $2, ville = $3, taille = $4, description = $5,
           site_web = $6, linkedin_url = $7, email_contact = $8, maj_le = NOW()
       WHERE id = $9
       RETURNING *`,
      [
        body.nom.trim().slice(0, 120),
        optionalText(body.secteur, 120),
        optionalText(body.ville, 120),
        optionalText(body.taille, 120),
        optionalText(body.description, 2000),
        optionalText(body.siteWeb, 300),
        optionalText(body.linkedinUrl, 300),
        optionalText(body.emailContact, 200),
        req.user.companyId,
      ]
    );
    if (!result.rowCount) {
      return res.status(404).json({ message: 'Entreprise introuvable.' });
    }
    return res.json(mapCompany(result.rows[0]));
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/company/offers
 * Toutes les offres de l'entreprise (sauf archivées), avec le nombre
 * de candidatures reçues et de nouvelles candidatures (statut envoyee).
 */
export async function listMyOffers(req, res, next) {
  try {
    const result = await pool.query(
      `SELECT o.*,
              COUNT(a.id) FILTER (WHERE a.statut <> 'a_postuler')::int AS nb_candidatures,
              COUNT(a.id) FILTER (WHERE a.statut = 'envoyee')::int     AS nb_nouvelles
       FROM offers o
       LEFT JOIN applications a ON a.offer_id = o.id
       WHERE o.company_id = $1 AND o.statut <> 'archivee'
       GROUP BY o.id
       ORDER BY o.cree_le DESC, o.id DESC`,
      [req.user.companyId]
    );

    return res.json(
      result.rows.map((row) => ({
        ...mapOffer(row),
        nbCandidatures: row.nb_candidatures,
        nbNouvelles: row.nb_nouvelles,
      }))
    );
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/company/applications?offerId=&statut=
 * Candidatures reçues. Les offres « à postuler » (simple note de
 * l'étudiant) ne sont pas visibles par l'entreprise.
 */
export async function listApplicants(req, res, next) {
  try {
    const params = [req.user.companyId];
    let filters = '';

    if (req.query.offerId !== undefined) {
      const offerId = toId(req.query.offerId);
      if (!offerId) {
        return res.status(400).json({ message: 'Identifiant de l’offre invalide.' });
      }
      params.push(offerId);
      filters += ` AND o.id = $${params.length}`;
    }

    if (req.query.statut !== undefined) {
      if (!['envoyee', ...COMPANY_STATUSES].includes(req.query.statut)) {
        return res.status(400).json({ message: 'Statut invalide.' });
      }
      params.push(req.query.statut);
      filters += ` AND a.statut = $${params.length}`;
    }

    const result = await pool.query(
      `${APPLICANT_SELECT}
       WHERE o.company_id = $1
         AND a.statut <> 'a_postuler'${filters}
       ORDER BY a.cree_le DESC, a.id DESC`,
      params
    );

    return res.json(result.rows.map(mapApplicant));
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/company/applications/:id  { statut: entretien | acceptee | refusee }
 * Seule l'entreprise décide de l'acceptation ou du refus.
 */
export async function updateApplicantStatus(req, res, next) {
  try {
    const applicationId = toId(req.params.id);
    const statut = req.body?.statut;

    if (!applicationId) {
      return res.status(404).json({ message: 'Candidature introuvable.' });
    }
    if (!COMPANY_STATUSES.includes(statut)) {
      return res.status(400).json({
        message: 'Statut invalide (entretien, acceptee ou refusee).',
      });
    }

    const result = await pool.query(
      `UPDATE applications a
       SET statut = $1, maj_le = NOW()
       FROM offers o
       WHERE a.id = $2
         AND o.id = a.offer_id
         AND o.company_id = $3
         AND a.statut <> 'a_postuler'
       RETURNING a.id`,
      [statut, applicationId, req.user.companyId]
    );

    if (!result.rowCount) {
      return res.status(404).json({ message: 'Candidature introuvable.' });
    }

    const view = await pool.query(`${APPLICANT_SELECT} WHERE a.id = $1`, [applicationId]);
    const applicant = view.rows[0];
    const company = await pool.query(`SELECT nom FROM companies WHERE id = $1`, [req.user.companyId]);
    await notifyUser(
      applicant.user_id,
      'candidature',
      STATUS_MESSAGES[statut](applicant.titre, company.rows[0]?.nom ?? 'L’entreprise'),
      '/suivi'
    );
    return res.json(mapApplicant(applicant));
  } catch (error) {
    next(error);
  }
}

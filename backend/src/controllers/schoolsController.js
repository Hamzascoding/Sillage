// Annuaire public des écoles partenaires.
// Un étudiant ne peut s'inscrire qu'avec l'adresse e-mail d'une de ces écoles.

import pool from '../postgres.js';
import { schoolDomains } from '../services/schools.js';
import { toId } from '../services/validate.js';

const SELECT_SCHOOLS = `
  SELECT s.*,
         COUNT(u.id) FILTER (WHERE u.role = 'etudiant' AND u.actif)::int AS nb_etudiants,
         COUNT(u.id) FILTER (WHERE u.role = 'etudiant' AND u.actif AND EXISTS (
           SELECT 1 FROM applications a WHERE a.user_id = u.id AND a.statut = 'acceptee'
         ))::int AS nb_places,
         (SELECT COUNT(*)::int FROM reviews r
          JOIN users au ON au.id = r.user_id
          WHERE au.school_id = s.id AND r.statut = 'publie') AS nb_avis
  FROM schools s
  LEFT JOIN users u ON u.school_id = s.id`;

function mapSchool(row) {
  return {
    id: row.id,
    nom: row.nom,
    type: row.type,
    description: row.description,
    ville: row.ville,
    adresse: row.adresse,
    siteWeb: row.site_web,
    linkedinUrl: row.linkedin_url,
    emailContact: row.email_contact,
    filieres: row.domaines ?? [],
    domainesEmail: schoolDomains(row),
    nbEtudiants: row.nb_etudiants,
    nbPlaces: row.nb_places,
    nbAvis: row.nb_avis,
  };
}

/** GET /api/schools */
export async function listSchools(req, res, next) {
  try {
    const result = await pool.query(`${SELECT_SCHOOLS} GROUP BY s.id ORDER BY s.nom`);
    return res.json(result.rows.map(mapSchool));
  } catch (error) {
    next(error);
  }
}

/** GET /api/schools/:id */
export async function getSchool(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ message: 'École introuvable.' });
    const result = await pool.query(`${SELECT_SCHOOLS} WHERE s.id = $1 GROUP BY s.id`, [id]);
    if (!result.rowCount) return res.status(404).json({ message: 'École introuvable.' });
    return res.json(mapSchool(result.rows[0]));
  } catch (error) {
    next(error);
  }
}

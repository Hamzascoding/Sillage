// Écoles : rattachement d'un étudiant par le domaine de son adresse e-mail.

import pool from '../postgres.js';

/** Domaine d'une adresse e-mail, en minuscules (ou null). */
export function emailDomain(email) {
  const at = typeof email === 'string' ? email.lastIndexOf('@') : -1;
  return at > 0 ? email.slice(at + 1).trim().toLowerCase() : null;
}

/**
 * Trouve l'école dont un domaine correspond à l'adresse.
 * Domaine exact (prenom@supcom.tn) ou sous-domaine (prenom@etudiant.supcom.tn).
 * Les domaines viennent de email_domaine et du tableau domaines_email.
 */
export async function findSchoolByEmail(email, db = pool) {
  const domain = emailDomain(email);
  if (!domain) return null;
  const result = await db.query(
    `SELECT s.id, s.nom
     FROM schools s
     CROSS JOIN LATERAL unnest(array_append(s.domaines_email, s.email_domaine)) AS d(domaine)
     WHERE d.domaine IS NOT NULL AND d.domaine <> ''
       AND ($1 = LOWER(d.domaine) OR $1 LIKE '%.' || LOWER(d.domaine))
     ORDER BY length(d.domaine) DESC
     LIMIT 1`,
    [domain]
  );
  return result.rows[0] ?? null;
}

/** Tous les domaines d'une école, sans doublon. */
export function schoolDomains(row) {
  return [...new Set([row.email_domaine, ...(row.domaines_email ?? [])].filter(Boolean).map((d) => d.toLowerCase()))];
}

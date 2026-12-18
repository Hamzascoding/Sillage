// Création de notifications internes. Une erreur ici ne doit jamais faire
// échouer l'action principale : elle est seulement journalisée.

import pool from '../postgres.js';

/** Notifie un utilisateur. */
export async function notifyUser(userId, type, message, lien = null, db = pool) {
  try {
    await db.query(
      `INSERT INTO notifications (user_id, type, message, lien) VALUES ($1, $2, $3, $4)`,
      [userId, type, message, lien]
    );
  } catch (error) {
    console.warn('Notification non enregistrée :', error.message);
  }
}

/** Notifie tous les comptes rattachés à une entreprise. */
export async function notifyCompany(companyId, type, message, lien = null) {
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, type, message, lien)
       SELECT id, $2, $3, $4 FROM users WHERE company_id = $1 AND actif`,
      [companyId, type, message, lien]
    );
  } catch (error) {
    console.warn('Notification non enregistrée :', error.message);
  }
}

/**
 * Notifie les administrateurs de la plateforme (comptes admin sans école) :
 * offres, entreprises et messages de contact.
 */
export async function notifyAdmins(type, message, lien = null) {
  try {
    await pool.query(
      `INSERT INTO notifications (user_id, type, message, lien)
       SELECT id, $1, $2, $3 FROM users WHERE role = 'admin' AND school_id IS NULL AND actif`,
      [type, message, lien]
    );
  } catch (error) {
    console.warn('Notification non enregistrée :', error.message);
  }
}

/**
 * Notifie les comptes d'une école (role admin rattaché à school_id).
 * Sans école connue, la plateforme reçoit la notification.
 */
export async function notifySchool(schoolId, type, message, lien = null, db = pool) {
  if (!schoolId) return notifyAdmins(type, message, lien);
  try {
    await db.query(
      `INSERT INTO notifications (user_id, type, message, lien)
       SELECT id, $2, $3, $4 FROM users WHERE role = 'admin' AND school_id = $1 AND actif`,
      [schoolId, type, message, lien]
    );
  } catch (error) {
    console.warn('Notification non enregistrée :', error.message);
  }
}

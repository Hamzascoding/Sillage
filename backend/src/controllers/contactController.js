
import pool from '../postgres.js';
import { iso } from '../services/mappers.js';
import { notifyAdmins } from '../services/notify.js';
import { toId } from '../services/validate.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SUBJECTS = ['Question générale', 'Compte et connexion', 'Entreprise partenaire', 'École partenaire', 'Signaler un problème'];

/** POST /api/contact (public) */
export async function sendMessage(req, res, next) {
  try {
    const { nom, email, sujet, message } = req.body ?? {};
    if (typeof nom !== 'string' || nom.trim().length < 2) {
      return res.status(400).json({ message: 'Indiquez votre nom.' });
    }
    if (typeof email !== 'string' || !EMAIL_RE.test(email.trim())) {
      return res.status(400).json({ message: 'Adresse e-mail invalide.' });
    }
    if (!SUBJECTS.includes(sujet)) {
      return res.status(400).json({ message: 'Choisissez un sujet.' });
    }
    if (typeof message !== 'string' || message.trim().length < 10 || message.trim().length > 3000) {
      return res.status(400).json({ message: 'Le message doit contenir entre 10 et 3000 caractères.' });
    }

    await pool.query(
      `INSERT INTO contact_messages (nom, email, sujet, message) VALUES ($1, $2, $3, $4)`,
      [nom.trim().slice(0, 120), email.trim().toLowerCase(), sujet, message.trim()]
    );
    await notifyAdmins('contact', `Nouveau message de contact : « ${sujet} ».`, '/ecole/utilisateurs?onglet=messages');

    return res.status(201).json({ message: 'Merci ! Votre message a bien été envoyé.' });
  } catch (error) {
    next(error);
  }
}

/** GET /api/admin/messages */
export async function listMessages(req, res, next) {
  try {
    const result = await pool.query(`SELECT * FROM contact_messages ORDER BY traite, cree_le DESC LIMIT 200`);
    return res.json(result.rows.map((row) => ({
      id: row.id, nom: row.nom, email: row.email, sujet: row.sujet,
      message: row.message, traite: row.traite, creeLe: iso(row.cree_le),
    })));
  } catch (error) {
    next(error);
  }
}

/** PATCH /api/admin/messages/:id { traite } */
export async function setMessageHandled(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id || typeof req.body?.traite !== 'boolean') {
      return res.status(400).json({ message: 'Requête invalide.' });
    }
    const result = await pool.query(
      `UPDATE contact_messages SET traite = $1 WHERE id = $2 RETURNING id, traite`,
      [req.body.traite, id]
    );
    if (!result.rowCount) return res.status(404).json({ message: 'Message introuvable.' });
    return res.json(result.rows[0]);
  } catch (error) {
    next(error);
  }
}

export { SUBJECTS };

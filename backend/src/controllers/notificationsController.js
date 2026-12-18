
import pool from '../postgres.js';
import { iso } from '../services/mappers.js';
import { toId } from '../services/validate.js';

/** GET /api/notifications : 30 dernières notifications + nombre de non lues. */
export async function listNotifications(req, res, next) {
  try {
    const [items, unread] = await Promise.all([
      pool.query(
        `SELECT id, type, message, lien, lu, cree_le
         FROM notifications WHERE user_id = $1
         ORDER BY cree_le DESC, id DESC LIMIT 30`,
        [req.user.id]
      ),
      pool.query(
        `SELECT COUNT(*)::int AS n FROM notifications WHERE user_id = $1 AND NOT lu`,
        [req.user.id]
      ),
    ]);
    return res.json({
      nonLues: unread.rows[0].n,
      items: items.rows.map((row) => ({ ...row, creeLe: iso(row.cree_le), cree_le: undefined })),
    });
  } catch (error) {
    next(error);
  }
}

/** PATCH /api/notifications/:id/lu */
export async function markRead(req, res, next) {
  try {
    const id = toId(req.params.id);
    if (!id) return res.status(404).json({ message: 'Notification introuvable.' });
    await pool.query(
      `UPDATE notifications SET lu = true WHERE id = $1 AND user_id = $2`,
      [id, req.user.id]
    );
    return res.status(204).end();
  } catch (error) {
    next(error);
  }
}

/** POST /api/notifications/tout-lu */
export async function markAllRead(req, res, next) {
  try {
    await pool.query(`UPDATE notifications SET lu = true WHERE user_id = $1 AND NOT lu`, [req.user.id]);
    return res.status(204).end();
  } catch (error) {
    next(error);
  }
}

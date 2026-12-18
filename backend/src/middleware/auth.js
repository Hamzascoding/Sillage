
import jwt from 'jsonwebtoken';
import { JWT_SECRET } from '../config.js';
import pool from '../postgres.js';

async function readUser(req) {
  const authorization = req.headers.authorization || '';
  const [scheme, token] = authorization.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return null;
  }

  let payload;

  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }

  const result = await pool.query(
    `SELECT id, nom, email, role, company_id, school_id, actif
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [payload.uid]
  );

  const row = result.rows[0];

  // Un compte désactivé par l'administration perd l'accès immédiatement.
  if (!row || !row.actif) {
    return null;
  }

  // Keep the object format expected by the existing controllers.
  return {
    id: row.id,
    nom: row.nom,
    email: row.email,
    role: row.role,
    companyId: row.company_id,
    schoolId: row.school_id,
  };
}

/** Identifies the user without blocking visitors. */
export async function optionalAuth(req, res, next) {
  try {
    req.user = await readUser(req);
    next();
  } catch (error) {
    next(error);
  }
}

/** Requires an authenticated user. */
export async function authenticate(req, res, next) {
  try {
    const user = await readUser(req);

    if (!user) {
      return res.status(401).json({
        message: 'Authentification requise.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

/** Requires one of the specified roles. */
export function requireRole(...roles) {
  return (req, res, next) =>
    roles.includes(req.user?.role)
      ? next()
      : res.status(403).json({
          message: 'Accès refusé pour ce rôle.',
        });
}

/** Administration de la plateforme : compte admin sans école. */
export function requirePlatformAdmin(req, res, next) {
  return req.user?.role === 'admin' && !req.user.schoolId
    ? next()
    : res.status(403).json({ message: 'Réservé à l’administration de la plateforme.' });
}

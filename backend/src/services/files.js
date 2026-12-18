// Enregistrement des fichiers envoyés en « data URL » (photo de profil, CV).

import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { UPLOAD_DIR } from '../config.js';

export const FILE_RULES = {
  photo: {
    types: { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' },
    maxBytes: 2 * 1024 * 1024,
    label: 'La photo doit être une image PNG, JPEG ou WebP de 2 Mo maximum.',
  },
  cv: {
    types: { 'application/pdf': 'pdf' },
    maxBytes: 5 * 1024 * 1024,
    label: 'Le CV doit être un fichier PDF de 5 Mo maximum.',
  },
};

/**
 * Décode « data:<mime>;base64,<données> ».
 * Renvoie { mime, buffer, ext } ou { error }.
 */
export function parseDataUrl(dataUrl, kind) {
  const rule = FILE_RULES[kind];
  const match = /^data:([\w.+-]+\/[\w.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl ?? '');
  if (!match || !rule.types[match[1]]) return { error: rule.label };

  const buffer = Buffer.from(match[2], 'base64');
  if (!buffer.length || buffer.length > rule.maxBytes) return { error: rule.label };

  return { mime: match[1], buffer, ext: rule.types[match[1]] };
}

/** Écrit le fichier sous UPLOAD_DIR/<userId>/ et renvoie son chemin relatif. */
export async function saveUpload(userId, { buffer, ext }) {
  const relative = path.posix.join(String(userId), `${randomUUID()}.${ext}`);
  const absolute = path.join(UPLOAD_DIR, relative);
  await mkdir(path.dirname(absolute), { recursive: true });
  await writeFile(absolute, buffer);
  return relative;
}

/** Chemin absolu d'un fichier, en refusant toute sortie de UPLOAD_DIR. */
export function uploadPath(relative) {
  const root = path.resolve(UPLOAD_DIR);
  const absolute = path.resolve(root, relative);
  if (!absolute.startsWith(root + path.sep)) {
    throw new Error('Chemin de fichier invalide.');
  }
  return absolute;
}

export async function readUpload(relative) {
  return readFile(uploadPath(relative));
}

/** Supprime un ancien fichier ; une absence n'est pas une erreur. */
export async function removeUpload(relative) {
  if (!relative) return;
  try {
    await unlink(uploadPath(relative));
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Suppression impossible :', error.message);
  }
}

export function mimeFromPath(relative) {
  const ext = path.extname(relative).slice(1).toLowerCase();
  return {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', pdf: 'application/pdf',
  }[ext] ?? 'application/octet-stream';
}

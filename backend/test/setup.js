// Outils des tests d'intégration (test/api.test.js).
//
// Ces tests utilisent une base PostgreSQL dédiée : TEST_DB_NAME.
// Elle est vidée et remplie avec db/schema.sql + db/seed.sql avant les tests.
// Ne jamais indiquer la base de travail ici.

import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import pg from 'pg';

export const TEST_DB_NAME = process.env.TEST_DB_NAME;

/** Recrée la base de test, puis redirige l'API vers elle. */
export async function resetTestDatabase() {
  if (!TEST_DB_NAME) throw new Error('TEST_DB_NAME manquant.');
  if (TEST_DB_NAME === process.env.DB_NAME) {
    throw new Error('TEST_DB_NAME doit être différent de DB_NAME (la base de travail serait effacée).');
  }

  const client = new pg.Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    database: TEST_DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  });
  await client.connect();
  try {
    for (const file of ['schema.sql', 'seed.sql']) {
      await client.query(await readFile(new URL(`../db/${file}`, import.meta.url), 'utf8'));
    }
  } finally {
    await client.end();
  }

  process.env.DB_NAME = TEST_DB_NAME;
}

/** Démarre l'API sur un port libre ; renvoie { base, close }. */
export async function startApi() {
  const { createApp } = await import('../src/app.js');
  const server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  return {
    base: `http://127.0.0.1:${port}/api`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** Petit client HTTP : renvoie { status, body }. */
export function client(base) {
  return async function call(method, path, { token, body } = {}) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    let parsed = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      // corps non JSON (fichier)
    }
    return { status: response.status, body: parsed, headers: response.headers };
  };
}

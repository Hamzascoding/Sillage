// Recrée la base Sillage : exécute db/schema.sql puis db/seed.sql.
// Usage : npm run db:reset            (demande une confirmation)
//         npm run db:reset -- --yes   (sans confirmation)
// ATTENTION : toutes les données de la base DB_NAME sont supprimées.

import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const dir = (name) => fileURLToPath(new URL(name, import.meta.url));

const config = {
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
};

async function confirm() {
  if (process.argv.includes('--yes')) return true;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(
    `Toutes les données de la base "${config.database}" sur ${config.host}:${config.port} seront supprimées. Continuer ? (oui/non) `,
  );
  rl.close();
  return ['oui', 'o', 'yes', 'y'].includes(answer.trim().toLowerCase());
}

async function main() {
  if (!config.database) {
    console.error('DB_NAME manquant : copiez backend/.env.example vers backend/.env et complétez-le.');
    process.exit(1);
  }
  if (!(await confirm())) {
    console.log('Annulé.');
    return;
  }

  const client = new pg.Client(config);
  await client.connect();
  try {
    for (const file of ['schema.sql', 'seed.sql']) {
      await client.query(await readFile(dir(file), 'utf8'));
      console.log(`✔ ${file}`);
    }
    const { rows } = await client.query(
      'SELECT role, COUNT(*)::int AS n FROM users GROUP BY role ORDER BY role',
    );
    console.log('Base prête :', rows.map((r) => `${r.n} ${r.role}`).join(', '));
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('Échec de la réinitialisation :', error.message);
  process.exit(1);
});

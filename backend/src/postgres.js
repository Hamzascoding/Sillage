
import "dotenv/config";
import pg from "pg";

const { Pool, types } = pg;

// Colonnes DATE : garder la chaîne 'YYYY-MM-DD' telle quelle.
// Sans cela, pg crée un objet Date à minuit heure locale, et toISOString()
// renvoie la veille en Tunisie (UTC+1).
types.setTypeParser(types.builtins.DATE, (value) => value);

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

pool.on("error", (error) => {
  console.error("Unexpected PostgreSQL error:", error);
});

/** Exécute `work(client)` dans une transaction (COMMIT ou ROLLBACK). */
export async function withTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export default pool;

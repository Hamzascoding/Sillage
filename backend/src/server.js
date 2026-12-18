
import "dotenv/config";
import { createApp } from "./app.js";
import { PORT } from "./config.js";
import pool from "./postgres.js";

async function startServer() {
  try {
    await pool.query("SELECT 1");

    console.log("PostgreSQL connected successfully!");

    createApp().listen(PORT, () => {
      console.log(
        `API Sillage disponible sur http://localhost:${PORT}/api`
      );
    });
  } catch (error) {
    console.error("Unable to connect to PostgreSQL:", error.message);
    process.exit(1);
  }
}

startServer();
  
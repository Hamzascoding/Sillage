import express from "express";
import cors from "cors";
import routes from "./routes/index.js";

export function createApp() {
  const app = express();
  app.use(cors());
  // 8 Mo : la photo et le CV arrivent encodés en base64 dans le JSON du profil.
  app.use(express.json({ limit: "8mb" }));

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api", routes);

  app.use((req, res) =>
    res.status(404).json({ message: "Route introuvable." }),
  );

  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") {
      return res.status(400).json({ message: "Corps de requête JSON invalide." });
    }
    if (err.type === "entity.too.large") {
      return res.status(413).json({ message: "Fichier trop volumineux (8 Mo maximum)." });
    }
    // Violations de contraintes PostgreSQL non interceptées par un contrôleur.
    if (err.code === "23505") {
      return res.status(409).json({ message: "Cet élément existe déjà." });
    }
    if (err.code === "23503" || err.code === "23514" || err.code === "22P02") {
      return res.status(400).json({ message: "Données invalides." });
    }
    console.error(err);
    res.status(500).json({ message: "Erreur interne du serveur." });
  });
  return app;
}

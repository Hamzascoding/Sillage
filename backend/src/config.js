import { fileURLToPath } from "node:url";

export const PORT = Number(process.env.PORT) || 3000;
export const JWT_SECRET =
  process.env.JWT_SECRET || "dev-secret-a-changer-en-production";
export const JWT_EXPIRES_IN = "2h";

// Dossier des fichiers déposés (photos de profil, CV). Hors du dépôt Git.
export const UPLOAD_DIR =
  process.env.UPLOAD_DIR || fileURLToPath(new URL("../uploads/", import.meta.url));

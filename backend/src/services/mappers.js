// Conversion des lignes PostgreSQL (snake_case) vers le format JSON de l'API.

/** Les colonnes DATE arrivent en 'YYYY-MM-DD' (voir postgres.js). */
const day = (value) => (value ? String(value).slice(0, 10) : null);

export function mapOffer(row) {
  return {
    id: row.id,
    companyId: row.company_id,
    titre: row.titre,
    type: row.type,
    niveau: row.niveau,
    mode: row.mode,
    ville: row.ville,
    dureeSemaines: row.duree_semaines,
    remunere: row.remunere,
    statut: row.statut,
    publieLe: day(row.publie_le),
    dateLimite: day(row.date_limite),
    description: row.description,
    missions: row.missions ?? [],
    profil: row.profil ?? [],
  };
}

/** Format public : le statut n'est utile qu'aux espaces entreprise et admin. */
export function publicOffer(row) {
  const { statut, ...offer } = mapOffer(row);
  return offer;
}

export function mapReviewNotes(row) {
  return {
    encadrement: Number(row.note_encadrement),
    missions: Number(row.note_missions),
    apprentissage: Number(row.note_apprentissage),
    ambiance: Number(row.note_ambiance),
    gratification: Number(row.note_gratification),
  };
}

export const iso = (value) =>
  value instanceof Date ? value.toISOString() : value ? new Date(value).toISOString() : null;

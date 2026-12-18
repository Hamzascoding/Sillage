// Petites fonctions de validation partagées par les contrôleurs.

export const NIVEAUX = ['1re année', '2e année', 'PFE'];
export const MODES = ['Sur site', 'Hybride', 'À distance'];

/** Identifiant entier strictement positif, sinon null. */
export function toId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export const isNonEmptyString = (value) =>
  typeof value === 'string' && value.trim().length > 0;

/** Date 'YYYY-MM-DD' valide (calendrier réel). */
export function isIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const isStringList = (value) =>
  Array.isArray(value) && value.every(isNonEmptyString);

/** Texte optionnel : chaîne nettoyée, ou null si vide / absent. */
export function optionalText(value, max = 2000) {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

/**
 * Valide les champs d'une offre (création ou modification).
 * Renvoie { error } ou { value } avec les champs nettoyés.
 */
export function validateOfferInput(body) {
  const {
    titre, type, niveau, mode, ville, dureeSemaines, remunere,
    dateLimite, description, missions, profil,
  } = body ?? {};

  if (
    !isNonEmptyString(titre) || !isNonEmptyString(type) || !niveau || !mode ||
    !isNonEmptyString(ville) || !isNonEmptyString(description) || !dateLimite
  ) {
    return { error: 'Veuillez remplir tous les champs obligatoires.' };
  }
  if (!NIVEAUX.includes(niveau)) return { error: 'Niveau invalide.' };
  if (!MODES.includes(mode)) return { error: 'Mode de travail invalide.' };

  const duree = Number(dureeSemaines);
  if (!Number.isInteger(duree) || duree <= 0 || duree > 52) {
    return { error: 'La durée doit être un nombre entier de semaines (1 à 52).' };
  }
  if (typeof remunere !== 'boolean') {
    return { error: 'Veuillez préciser si le stage est rémunéré.' };
  }
  if (!isIsoDate(dateLimite)) return { error: 'Date limite invalide.' };

  const list = (value) => (value === undefined ? [] : value);
  if (!isStringList(list(missions)) || !isStringList(list(profil))) {
    return { error: 'Les missions et le profil doivent être des listes de textes.' };
  }

  return {
    value: {
      titre: titre.trim(),
      type: type.trim(),
      niveau,
      mode,
      ville: ville.trim(),
      dureeSemaines: duree,
      remunere,
      dateLimite,
      description: description.trim(),
      missions: list(missions).map((m) => m.trim()),
      profil: list(profil).map((p) => p.trim()),
    },
  };
}

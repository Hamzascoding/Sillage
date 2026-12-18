export type Niveau = '1re année' | '2e année' | 'PFE';
export type Mode = 'Sur site' | 'Hybride' | 'À distance';
export type Statut = 'a_postuler' | 'envoyee' | 'entretien' | 'acceptee' | 'refusee';

export interface User {
  id: number;
  nom: string;
  email: string;
  role: 'etudiant' | 'entreprise' | 'admin';
  /** École de l'étudiant, ou école administrée (null : plateforme ou entreprise). */
  ecole?: { id: number; nom: string } | null;
}

/** Espace affiché : un compte admin est soit une école, soit la plateforme. */
export type SpaceKey = 'etudiant' | 'entreprise' | 'ecole' | 'plateforme';

export interface School {
  id: number;
  nom: string;
  type: 'ecole' | 'universite' | 'institut';
  description: string | null;
  ville: string | null;
  adresse: string | null;
  siteWeb: string | null;
  linkedinUrl: string | null;
  emailContact: string | null;
  filieres: string[];
  domainesEmail: string[];
  nbEtudiants: number;
  nbPlaces: number;
  nbAvis: number;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface CompanySummary {
  id: number;
  nom: string;
  secteur: string;
  ville: string;
  note: number | null;
  nbAvis: number;
  nbOffres?: number;
}

export interface Offer {
  id: number;
  titre: string;
  type: string;
  niveau: Niveau;
  mode: Mode;
  ville: string;
  dureeSemaines: number;
  remunere: boolean;
  description: string;
  missions: string[];
  profil: string[];
  publieLe: string;
  dateLimite: string;
  entreprise: CompanySummary;
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pages: number;
  limit: number;
}

export interface Review {
  id: number;
  auteur: string;
  contexte: string;
  notes: Record<string, number>;
  noteGlobale: number;
  commentaire: string;
  creeLe: string;
  verifie: boolean;
}

export interface CompanyDetail extends CompanySummary {
  taille: string;
  description: string;
  siteWeb?: string | null;
  linkedinUrl?: string | null;
  criteres: Record<string, number | null>;
  offres: Offer[];
  avis: Review[];
  peutDeposerAvis: boolean;
}

export interface ApplicationView {
  id: number;
  statut: Statut;
  majLe?: string;
  offreId: number;
  titre: string;
  entreprise: string;
  ville: string;
  mode: Mode | '';
  echeance: string;
  creeLe: string;
}

export interface OfferFilters {
  q?: string;
  niveau?: string;
  mode?: string;
  remunere?: boolean;
  noteMin?: number;
  tri?: string;
  page?: number;
  limit?: number;
}

export interface ReviewPayload {
  notes: Record<string, number>;
  commentaire: string;
  contexte: string;
}

export const CRITERES = [
  { key: 'encadrement', label: 'Encadrement' },
  { key: 'missions', label: 'Missions' },
  { key: 'apprentissage', label: 'Apprentissage' },
  { key: 'ambiance', label: 'Ambiance' },
  { key: 'gratification', label: 'Gratification' },
] as const;

// ---------------------------------------------------------------------------
// Types ajoutés pour les espaces connectés (API PostgreSQL)
// ---------------------------------------------------------------------------

export type OfferStatut = 'brouillon' | 'en_attente' | 'publiee' | 'rejetee' | 'archivee';

/** Offre vue par son entreprise ou par l'administration (avec statut). */
export interface ManagedOffer extends Offer {
  statut: OfferStatut;
  nbCandidatures?: number;
  nbNouvelles?: number;
}

export interface OfferPayload {
  titre: string;
  type: string;
  niveau: Niveau;
  mode: Mode;
  ville: string;
  dureeSemaines: number;
  remunere: boolean;
  dateLimite: string;
  description: string;
  missions: string[];
  profil: string[];
  brouillon?: boolean;
}

export interface MyCompany {
  id: number;
  nom: string;
  secteur: string | null;
  ville: string | null;
  taille: string | null;
  description: string | null;
  siteWeb: string | null;
  linkedinUrl: string | null;
  emailContact: string | null;
  valide: boolean;
}

export type CompanyDecision = 'entretien' | 'acceptee' | 'refusee';

export interface Applicant {
  id: number;
  statut: Statut;
  creeLe: string;
  majLe: string;
  offre: { id: number; titre: string };
  etudiant: {
    id: number;
    nom: string;
    email: string;
    ecole: string | null;
    formation: string | null;
    specialite: string | null;
    niveau: string | null;
    ville: string | null;
    competences: string[];
    cvDocumentId: number | null;
  };
}

export interface StudentProfile {
  nom: string;
  email: string;
  telephone: string;
  ecole: string;
  formation: string;
  specialite: string;
  niveau: Niveau | '';
  anneeUniversitaire: string;
  ville: string;
  description: string;
  competences: string[];
  langues: string[];
  photoDataUrl: string;
  cv: { id: number; nom: string } | null;
}

export interface ProfilePayload extends Omit<StudentProfile, 'email' | 'cv' | 'photoDataUrl'> {
  photoDataUrl?: string;
  cvDataUrl?: string;
  cvName?: string;
}

export interface AlertCriteria {
  q?: string;
  niveau?: Niveau;
  mode?: Mode;
  remunere?: boolean;
  noteMin?: number;
}

export interface SearchAlert {
  id: number;
  nom: string;
  criteres: AlertCriteria;
  active: boolean;
  creeLe: string;
  nbOffres: number;
  nbNouvelles: number;
  apercu: { id: number; titre: string; entreprise: string }[];
}

export interface AppNotification {
  id: number;
  type: string;
  message: string;
  lien: string | null;
  lu: boolean;
  creeLe: string;
}

export interface Recommendation extends Offer {
  score: number;
  raisons: string[];
}

export interface ReviewableCompany {
  id: number;
  nom: string;
  secteur: string;
  ville: string;
}

export type ReviewFilter = 'en_attente' | 'signale' | 'publie' | 'rejete';

export interface ModeratedReview {
  id: number;
  companyId: number;
  entreprise: string | null;
  auteur: string;
  contexte: string;
  notes: Record<string, number>;
  noteGlobale: number;
  commentaire: string;
  creeLe: string;
  statut: 'en_attente' | 'publie' | 'rejete';
  verifie: boolean;
  modereLe: string | null;
  moderePar: string | null;
  signale: boolean;
  motifSignalement: string | null;
  signaleLe: string | null;
}

export type ReviewCounts = Record<ReviewFilter, number>;

export interface AdminStats {
  perimetre: 'ecole' | 'plateforme';
  ecole: { id: number; nom: string } | null;
  utilisateurs: Partial<Record<'etudiant' | 'entreprise' | 'admin', number>>;
  offres: Partial<Record<OfferStatut, number>>;
  candidatures: Partial<Record<Statut, number>>;
  avis: Partial<Record<'en_attente' | 'publie' | 'rejete', number>>;
  entreprises: { validees: number; en_attente: number };
  placement: { etudiants: number; places: number; taux: number };
  topEntreprises: { id: number; nom: string; candidatures: number; acceptees: number }[];
}

export interface AdminUser {
  id: number;
  nom: string;
  email: string;
  role: User['role'];
  actif: boolean;
  entreprise: string | null;
  ecole: string | null;
  creeLe: string;
}

export interface AdminCompany {
  id: number;
  nom: string;
  secteur: string | null;
  ville: string | null;
  valide: boolean;
  nbOffres: number;
  creeLe: string;
}

export interface ContactMessage {
  id: number;
  nom: string;
  email: string;
  sujet: string;
  message: string;
  traite: boolean;
  creeLe: string;
}

export const CONTACT_SUBJECTS = [
  'Question générale',
  'Compte et connexion',
  'Entreprise partenaire',
  'École partenaire',
  'Signaler un problème',
] as const;

export const STATUT_LABELS: Record<Statut, string> = {
  a_postuler: 'À postuler',
  envoyee: 'Envoyée',
  entretien: 'Entretien',
  acceptee: 'Acceptée',
  refusee: 'Refusée',
};

export const OFFER_STATUT_LABELS: Record<OfferStatut, string> = {
  brouillon: 'Brouillon',
  en_attente: 'En attente',
  publiee: 'Publiée',
  rejetee: 'Refusée',
  archivee: 'Archivée',
};

# Sillage — Plateforme de stages et de PFE

> Trouver le bon stage, grâce à ceux qui y sont passés.

Sillage est une application web qui centralise les offres de stage et de
projets de fin d'études (PFE) pour les élèves-ingénieurs. Elle réunit cinq
types d'utilisateurs : visiteurs, étudiants, entreprises, écoles et
administration du site.

Projet réalisé dans le cadre du module **Projet Web**, SUP'COM, 2026/2027.

## Sommaire

1. [Choix des technologies](#1-choix-des-technologies)
2. [Rôles et fonctionnalités](#2-rôles-et-fonctionnalités)
3. [Pages principales](#3-pages-principales)
4. [Architecture du projet](#4-architecture-du-projet)
5. [Base de données](#5-base-de-données)
6. [Prérequis](#6-prérequis)
7. [Installation et lancement](#7-installation-et-lancement)
8. [Comptes de démonstration](#8-comptes-de-démonstration)
9. [Tests](#9-tests)
10. [Dépannage](#10-dépannage)
11. [Limites et évolutions possibles](#11-limites-et-évolutions-possibles)

## 1. Choix des technologies

### Frontend

- **Angular 19** (composants autonomes, signals, contrôle de flux `@if`/`@for`).
- **TypeScript** : typage des données échangées avec l'API (`core/models.ts`).
- **Angular Router** : chargement différé des pages et *guards* par rôle.
- **Reactive Forms** : connexion, inscription, offres, profil, contact.
- **Tailwind CSS** : charte graphique centralisée dans `tailwind.config.js`,
  mode clair par défaut et mode sombre au choix.
- **Leaflet + OpenStreetMap** : carte des entreprises.

### Backend

- **Node.js 20 et Express** : API REST.
- **PostgreSQL** (module `pg`) : toutes les données de l'application.
- **JWT** : authentification ; **bcryptjs** : hachage des mots de passe.
- **node:test** : tests unitaires et tests d'intégration sur une vraie base.

### Tests de bout en bout

- **Playwright** : un parcours complet dans le navigateur pour chaque type
  de compte (`frontend/e2e`).

## 2. Rôles et fonctionnalités

### Visiteur

- Catalogue des offres avec recherche, filtres (niveau, mode, gratification,
  note de l'entreprise), tri et pagination.
- Fiche d'une offre ; annuaire et fiche des entreprises avec avis vérifiés.
- Carte des entreprises, liste des écoles partenaires, pages d'information,
  formulaire de contact.
- Interface en français ou en anglais (bouton FR / EN), mode clair ou sombre.

### Étudiant

- **Inscription réservée aux écoles partenaires** : l'adresse e-mail doit
  appartenir au domaine d'une école (`@supcom.tn`, `@enit.utm.tn`…).
  Le compte est rattaché à cette école, qui reçoit une notification.
- Tableau de bord : indicateurs, complétion du profil, recommandations
  d'offres, rappel pour déposer un avis, calendrier des dates limites.
- Candidature en un clic avec le CV du profil joint automatiquement,
  ou « Garder pour plus tard ».
- « Mes candidatures » : recherche, filtres et tri ; le statut est mis à
  jour par l'entreprise.
- Favoris et alertes de recherche (créées depuis la page Offres).
- Profil : informations, compétences, langues, photo et CV (PDF).
- Avis sur une entreprise après un stage accepté ; signalement d'un avis.

### Entreprise

- Fiche visible dans l'annuaire dès l'inscription.
- Création, modification et archivage des offres ; une offre est
  **publiée immédiatement** (ou gardée en brouillon).
- Candidatures reçues : profil et CV du candidat, décision
  (entretien, acceptée, refusée) ; l'étudiant est notifié.

### École (compte d'administration d'une école)

- Voit **uniquement ses étudiants** (comptes rattachés à son domaine
  e-mail) et peut désactiver ou réactiver leurs comptes.
- Modère **uniquement les avis de ses étudiants** : en attente, signalés,
  publiés, rejetés.
- Tableau de bord : taux de placement, candidatures et avis de ses
  étudiants, entreprises qui les accueillent.
- N'a aucun droit sur les entreprises ni sur les offres.

### Administration du site

- Autorité complète sur le site : retirer ou remettre en ligne une offre,
  suspendre ou réactiver une entreprise, gérer tous les comptes,
  modérer tous les avis, lire les messages de contact.
- Statistiques globales.

### Commun

- Notifications internes (cloche) : candidature, décision, avis,
  inscription d'un étudiant, retrait d'une offre…
- Interface responsive avec barre d'onglets sur mobile ; mode sombre.

## 3. Pages principales

| Page | Route | Accès |
| --- | --- | --- |
| Accueil | `/` | Tous |
| Offres / détail | `/offres`, `/offres/:id` | Tous |
| Entreprises / fiche | `/entreprises`, `/entreprises/:id` | Tous |
| Écoles partenaires | `/ecoles` | Tous |
| Carte | `/carte` | Tous |
| Comment ça marche, À propos, Contact, Mentions légales | `/comment-ca-marche`, `/a-propos`, `/contact`, `/mentions-legales` | Tous |
| Connexion / inscription | `/connexion` | Tous |
| Tableau de bord étudiant | `/etudiant` | Étudiant |
| Mes candidatures | `/suivi` | Étudiant |
| Favoris et alertes | `/favoris` | Étudiant |
| Profil et CV | `/profil` | Étudiant |
| Espace entreprise | `/espace-entreprise` (+ `/offres`, `/nouvelle-offre`, `/candidatures`, `/fiche`) | Entreprise |
| Tableau de bord école ou statistiques du site | `/ecole` | École, administration |
| Avis | `/ecole/avis` | École (ses étudiants), administration (tous) |
| Étudiants / comptes et entreprises | `/ecole/utilisateurs` | École (ses étudiants), administration (tous) |
| Gestion des offres | `/ecole/offres` | Administration du site |

## 4. Architecture du projet

```text
sillage/
├── frontend/
│   ├── e2e/                  # Tests Playwright (un parcours par rôle)
│   ├── public/
│   ├── src/app/
│   │   ├── core/             # API, authentification, guards, modèles, thème, langue, notifications
│   │   │   └── i18n/en.ts    # Traductions anglaises (clé = texte français)
│   │   ├── pages/            # Pages (admin, student, company-dashboard, info, map, schools…)
│   │   └── shared/           # En-tête, pied de page, gabarit des espaces, composants
│   ├── playwright.config.ts
│   ├── proxy.conf.json       # Proxy de développement (/api → backend)
│   └── tailwind.config.js
│
├── backend/
│   ├── db/
│   │   ├── schema.sql        # Tables, contraintes, index, vue company_ratings
│   │   ├── seed.sql          # Données de démonstration
│   │   └── reset.js          # npm run db:reset
│   ├── src/
│   │   ├── controllers/      # Une ressource par fichier
│   │   ├── middleware/       # Authentification, rôles, administration du site
│   │   ├── routes/index.js   # Toutes les routes de l'API
│   │   ├── services/         # Validation, notifications, fichiers, écoles, notes
│   │   ├── app.js
│   │   ├── config.js
│   │   ├── postgres.js       # Pool de connexions PostgreSQL
│   │   └── server.js
│   ├── test/                 # Tests unitaires et d'intégration
│   ├── uploads/              # Photos et CV déposés (créé au besoin)
│   └── .env.example
│
└── README.md
```

## 5. Base de données

Tables principales : `schools`, `companies`, `users`, `student_profiles`,
`documents`, `offers`, `applications`, `reviews`, `favorites`, `alerts`,
`notifications`, `contact_messages`, et la vue `company_ratings`.

- Le rôle `admin` couvre deux types de comptes : avec `users.school_id`,
  c'est une **école** ; sans école, c'est l'**administration du site**.
- `schools.email_domaine` et `schools.domaines_email` listent les domaines
  acceptés pour l'inscription des étudiants (sous-domaines compris).
- Statuts d'une offre : `brouillon`, `publiee`, `rejetee` (retirée par
  l'administration), `archivee`.
- Statuts d'une candidature : `a_postuler`, `envoyee`, `entretien`,
  `acceptee`, `refusee`.
- Statuts d'un avis : `en_attente`, `publie`, `rejete` (+ signalement).

## 6. Prérequis

| Outil | Version | Vérification |
| --- | --- | --- |
| Node.js | 20 ou plus | `node -v` |
| npm | fourni avec Node | `npm -v` |
| PostgreSQL | 14 ou plus (testé avec 16 et 18) | `psql --version` |
| Navigateur | récent | — |

## 7. Installation et lancement

### Étape 1 — Créer la base

Dans `psql` (ou pgAdmin) :

```sql
CREATE DATABASE sillage_db;
```

### Étape 2 — Configurer le backend

```bash
cd backend
npm install
```

Copier `.env.example` vers `.env`, puis renseigner `DB_NAME`, `DB_USER`,
`DB_PASSWORD` et `JWT_SECRET`. Le fichier `.env` contient des secrets : il
ne doit pas être publié.

### Étape 3 — Charger le schéma et les données de démonstration

```bash
npm run db:reset
```

**Attention :** cette commande efface toutes les données de la base
indiquée dans `.env`, puis recrée les tables et les données de
démonstration. Elle demande une confirmation (`--yes` pour l'éviter).

### Étape 4 — Lancer l'API

```bash
npm start          # ou npm run dev (redémarrage automatique)
```

Vérification : http://localhost:3000/api/health

### Étape 5 — Lancer le frontend (deuxième terminal)

```bash
cd frontend
npm install
npm start
```

Application : http://localhost:4200

### Scripts disponibles

| Dossier | Commande | Description |
| --- | --- | --- |
| `backend` | `npm start` / `npm run dev` | Lance l'API |
| `backend` | `npm run db:reset` | Recrée le schéma et les données de démonstration |
| `backend` | `npm test` | Tests unitaires (+ intégration si `TEST_DB_NAME` est défini) |
| `backend` | `npm run test:api` | Tests d'intégration de l'API |
| `frontend` | `npm start` | Serveur de développement Angular |
| `frontend` | `npm run build` | Compilation de production |
| `frontend` | `npm run e2e` | Tests de bout en bout (Playwright) |

## 8. Comptes de démonstration

| Type | Adresse e-mail | Mot de passe |
| --- | --- | --- |
| Étudiant (SUP'COM) | `aziz@supcom.tn` | `demo1234` |
| Étudiante (SUP'COM) | `yasmine@supcom.tn` | `demo1234` |
| Étudiant (ENIT) | `amine@enit.utm.tn` | `demo1234` |
| Entreprise (Entreprise A) | `entreprise@demo.tn` | `entreprise1234` |
| École SUP'COM | `admin@demo.tn` | `admin1234` |
| École ENIT | `admin@enit.utm.tn` | `ecole1234` |
| École INSAT | `admin@insat.ucar.tn` | `ecole1234` |
| École ESPRIT | `admin@esprit.tn` | `ecole1234` |
| Administration du site | `plateforme@demo.tn` | `plateforme1234` |

La page Connexion affiche un compte par type : un clic remplit le formulaire.

Les auteurs des avis de démonstration ont aussi un compte (`demo1234`) :
`karim@enit.utm.tn`, `sana@supcom.tn`, `rania@insat.ucar.tn`,
`omar@esprit.tn`, `hela@enit.utm.tn`, `yassine@supcom.tn`, `nour@supcom.tn`.

Les dates des offres sont calculées à partir du jour de `db:reset` : les
offres restent ouvertes le jour de la démonstration.

## 9. Tests

### Tests du backend

```bash
cd backend
npm test
```

Sans `TEST_DB_NAME`, seuls les tests unitaires s'exécutent. Pour lancer
aussi les tests d’intégration (55 tests au total, dont le périmètre de chaque école),
créer une base dédiée puis indiquer son nom dans `.env` :

```sql
CREATE DATABASE sillage_test;
```

```text
TEST_DB_NAME=sillage_test
```

Cette base est **effacée à chaque lancement** ; elle doit être différente
de `DB_NAME` (le test refuse de démarrer sinon).

### Tests de bout en bout (navigateur)

Prérequis : base remise à zéro, API et frontend démarrés.

```bash
cd frontend
npx playwright install chromium   # première fois seulement
npm run e2e
```

Les 11 tests parcourent le site comme un utilisateur : interface (liens
Connexion / S’inscrire, comptes de démonstration, passage en anglais), visiteur, étudiant
(inscription avec l'e-mail de l'école, candidature), entreprise (offre
publiée, entretien proposé), école (voit seulement ses étudiants, pas
d'accès aux offres) et administration (retrait d'une offre). Les données
créées portent un suffixe unique : les tests peuvent être relancés.

## 10. Dépannage

| Problème | Solution |
| --- | --- |
| `password authentication failed` au démarrage | Vérifier `DB_USER` et `DB_PASSWORD` dans `backend/.env`. |
| `database "…" does not exist` | Créer la base (étape 1) et vérifier `DB_NAME`. |
| `relation "…" does not exist` | Lancer `npm run db:reset`. |
| Les comptes de démonstration ne fonctionnent pas | Lancer `npm run db:reset` (les comptes sont dans `backend/db/seed.sql`). |
| Inscription étudiant refusée | Utiliser l'adresse d'une école de la page `/ecoles`. |
| Le frontend s'affiche sans données | Vérifier http://localhost:3000/api/health et `frontend/proxy.conf.json`. |
| La carte reste grise | Les fonds de carte viennent d'openstreetmap.org : vérifier la connexion Internet. |
| Port 3000 ou 4200 déjà utilisé | Arrêter l'ancienne instance (`Ctrl + C`) ou changer `PORT` dans `.env`. |

## 11. Limites et évolutions possibles

- Les e-mails ne sont pas envoyés : les notifications restent internes au site.
- L'adresse e-mail n'est pas vérifiée par un lien de confirmation ; le
  domaine de l'école suffit pour l'inscription.
- Les fichiers (photos, CV) sont stockés sur le disque du serveur
  (`backend/uploads/`), pas dans un service de stockage dédié.
- L’interface existe en français et en anglais (bouton FR / EN de l’en-tête).
  Les contenus saisis (offres, avis, descriptions) restent dans leur langue d’origine.

---

Projet Sillage — Projet Web, SUP'COM 2026/2027.

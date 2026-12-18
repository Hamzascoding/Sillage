
import test from 'node:test';
import assert from 'node:assert/strict';

import { normalize, displayName } from '../src/services/text.js';
import { computeRating, reviewScore } from '../src/services/ratings.js';
import {
  enrichOffer,
  filterOffers,
  paginate,
} from '../src/services/offers.js';
import {
  hasAcceptedApplication,
  hasReviewed,
  isValidStatut,
} from '../src/services/applications.js';

const companies = [
  { id: 1, nom: 'Tech Solutions', secteur: 'Informatique', ville: 'Tunis' },
  { id: 2, nom: 'Data Company', secteur: 'Data', ville: 'Sfax' },
  { id: 3, nom: 'New Company', secteur: 'Conseil', ville: 'Sousse' },
];

const reviews = [
  {
    companyId: 1,
    statut: 'publie',
    notes: {
      encadrement: 5,
      missions: 5,
      apprentissage: 4,
      ambiance: 5,
      gratification: 4,
    },
  },
  {
    companyId: 1,
    statut: 'en_attente',
    notes: {
      encadrement: 1,
      missions: 1,
      apprentissage: 1,
      ambiance: 1,
      gratification: 1,
    },
  },
  {
    companyId: 2,
    statut: 'publie',
    notes: {
      encadrement: 3,
      missions: 4,
      apprentissage: 4,
      ambiance: 3,
      gratification: 3,
    },
  },
];

const ratings = {
  1: computeRating(reviews.filter((r) => r.companyId === 1)),
  2: computeRating(reviews.filter((r) => r.companyId === 2)),
  3: computeRating([]),
};

const companiesById = Object.fromEntries(
  companies.map((company) => [company.id, company])
);

const offers = [
  {
    id: 1,
    companyId: 1,
    titre: 'Stage sécurité réseau',
    niveau: 'PFE',
    mode: 'Hybride',
    remunere: true,
    publieLe: '2026-11-10',
    dateLimite: '2026-12-10',
    description: 'Sécurité et administration réseau',
    missions: ['Audit réseau', 'Sécurité informatique'],
    profil: ['Linux'],
  },
  {
    id: 2,
    companyId: 2,
    titre: 'Développeur Angular',
    niveau: '2e année',
    mode: 'Sur site',
    remunere: true,
    publieLe: '2026-11-08',
    dateLimite: '2026-12-20',
    description: 'Développement web frontend',
    missions: ['Angular', 'TypeScript'],
    profil: ['JavaScript'],
  },
  {
    id: 3,
    companyId: 3,
    titre: 'Assistant informatique',
    niveau: 'PFE',
    mode: 'Hybride',
    remunere: false,
    publieLe: '2026-11-05',
    dateLimite: '2026-12-15',
    description: 'Support informatique',
    missions: ['Assistance technique'],
    profil: ['Windows'],
  },
];

const enrichedOffers = () =>
  offers.map((offer) =>
    enrichOffer(offer, companiesById, ratings)
  );

test('normalize retire les accents et la casse', () => {
  assert.equal(normalize('  Sécurité Réseau '), 'securite reseau');
});

test('displayName abrège le nom de famille', () => {
  assert.equal(displayName('Aziz Ben Salah'), 'Aziz S.');
  assert.equal(displayName('Aziz'), 'Aziz');
  assert.equal(displayName(''), 'Étudiant');
});

test('computeRating ignore les avis non publiés et renvoie null sans avis', () => {
  const rating = ratings[1];

  assert.equal(rating.count, 1);
  assert.equal(rating.note, 4.6);
  assert.equal(ratings[3].note, null);

  assert.equal(
    reviewScore({
      notes: {
        encadrement: 5,
        missions: 4,
        apprentissage: 4,
        ambiance: 4,
        gratification: 3,
      },
    }),
    4
  );
});

test('filterOffers combine niveau, mode et rémunération', () => {
  const result = filterOffers(enrichedOffers(), {
    niveau: 'PFE',
    mode: 'Hybride',
    remunere: 'true',
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].id, 1);
});

test('filterOffers recherche sans tenir compte des accents', () => {
  const result = filterOffers(enrichedOffers(), {
    q: 'securite',
  });

  assert.ok(result.some((offer) => offer.titre.includes('sécurité')));
});

test('filterOffers : noteMin exclut les entreprises sans note suffisante', () => {
  const result = filterOffers(enrichedOffers(), {
    noteMin: '4.5',
  });

  assert.equal(result.length, 1);
  assert.ok(result.every((offer) => offer.entreprise.note >= 4.5));
});

test('filterOffers trie par note et par date', () => {
  const byNote = filterOffers(enrichedOffers(), { tri: 'note' });

  assert.ok(
    (byNote[0].entreprise.note ?? 0) >=
    (byNote[byNote.length - 1].entreprise.note ?? 0)
  );

  const recent = filterOffers(enrichedOffers(), { tri: 'recent' });

  assert.ok(recent[0].publieLe >= recent[1].publieLe);
});

test('paginate borne la page et la taille', () => {
  const items = Array.from({ length: 13 }, (_, i) => i);
  const result = paginate(items, 99, 6);

  assert.equal(result.page, 3);
  assert.equal(result.pages, 3);
  assert.deepEqual(result.items, [12]);
  assert.equal(paginate([], 1, 6).pages, 1);
});

test('règles des candidatures et des avis', () => {
  const applications = [
    { id: 1, userId: 10, offerId: 1, statut: 'acceptee' },
    { id: 2, userId: 11, offerId: 2, statut: 'envoyee' },
  ];

  const applicationOffers = [
    { id: 1, companyId: 1 },
    { id: 2, companyId: 2 },
  ];

  const studentReviews = [
    { userId: 10, companyId: 1 },
  ];

  assert.equal(isValidStatut('entretien'), true);
  assert.equal(isValidStatut('inconnu'), false);

  assert.equal(
    hasAcceptedApplication(10, 1, applications, applicationOffers),
    true
  );

  assert.equal(
    hasAcceptedApplication(10, 2, applications, applicationOffers),
    false
  );

  assert.equal(hasReviewed(10, 1, studentReviews), true);
  assert.equal(hasReviewed(10, 2, studentReviews), false);
});

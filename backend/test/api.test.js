// Tests d'intégration de l'API sur une vraie base PostgreSQL.
// Lancer : npm run test:api   (TEST_DB_NAME doit être défini dans .env)

import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { TEST_DB_NAME, client, resetTestDatabase, startApi } from './setup.js';

const skip = TEST_DB_NAME ? false : 'TEST_DB_NAME non défini : tests d’intégration ignorés.';

// Petit PDF et petite image PNG valides, encodés en data URL.
const PDF = `data:application/pdf;base64,${Buffer.from('%PDF-1.4\n%test\n').toString('base64')}`;
const PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

const OFFER = {
  titre: 'Stage de test',
  type: 'PFE',
  niveau: 'PFE',
  mode: 'Hybride',
  ville: 'Tunis',
  dureeSemaines: 24,
  remunere: true,
  dateLimite: '2099-06-30',
  description: 'Offre créée par les tests.',
  missions: ['Mission 1'],
  profil: ['Profil 1'],
};

describe('API Sillage (PostgreSQL)', { skip }, () => {
  let api;
  let call;
  const tokens = {};

  before(async () => {
    process.env.UPLOAD_DIR = await mkdtemp(path.join(os.tmpdir(), 'sillage-uploads-'));
    await resetTestDatabase();
    api = await startApi();
    call = client(api.base);

    for (const [role, email, motDePasse] of [
      ['etudiant', 'aziz@supcom.tn', 'demo1234'],
      ['entreprise', 'entreprise@demo.tn', 'entreprise1234'],
      ['admin', 'admin@demo.tn', 'admin1234'], // école SUP'COM
      ['enit', 'admin@enit.utm.tn', 'ecole1234'], // école ENIT
      ['plateforme', 'plateforme@demo.tn', 'plateforme1234'],
    ]) {
      const { status, body } = await call('POST', '/auth/login', { body: { email, motDePasse } });
      assert.equal(status, 200, `connexion ${role}`);
      tokens[role] = body.token;
    }
  });

  after(async () => {
    await api?.close();
    const { default: pool } = await import('../src/postgres.js');
    await pool.end();
  });

  describe('authentification', () => {
    test('mauvais mot de passe : 401', async () => {
      const { status } = await call('POST', '/auth/login', {
        body: { email: 'aziz@supcom.tn', motDePasse: 'faux-mot-de-passe' },
      });
      assert.equal(status, 401);
    });

    test('inscription étudiant : e-mail d’une école obligatoire', async () => {
      const { status, body } = await call('POST', '/auth/register', {
        body: { nom: 'Sans École', email: 'quelquun@gmail.com', motDePasse: '12345678', role: 'etudiant' },
      });
      assert.equal(status, 400);
      assert.match(body.message, /SUP'COM/);
    });

    test('inscription étudiant puis doublon (casse différente) : 201 puis 409 ; l’école est notifiée', async () => {
      const body = { nom: 'Nouvel Étudiant', email: 'nouveau@supcom.tn', motDePasse: '12345678', role: 'etudiant' };
      const first = await call('POST', '/auth/register', { body });
      assert.equal(first.status, 201);
      assert.equal(first.body.user.role, 'etudiant');
      assert.equal(first.body.user.ecole.nom, "SUP'COM");
      assert.ok(first.body.token);

      const again = await call('POST', '/auth/register', { body: { ...body, email: 'NOUVEAU@supcom.tn' } });
      assert.equal(again.status, 409);

      const supcom = await call('GET', '/notifications', { token: tokens.admin });
      assert.ok(supcom.body.items.some((n) => n.message.includes('nouveau@supcom.tn')));
      const enit = await call('GET', '/notifications', { token: tokens.enit });
      assert.ok(!enit.body.items.some((n) => n.message.includes('nouveau@supcom.tn')));
    });

    test('sous-domaine et domaine secondaire acceptés', async () => {
      const sub = await call('POST', '/auth/register', {
        body: { nom: 'Élève Sous Domaine', email: 'eleve@etudiant.supcom.tn', motDePasse: '12345678', role: 'etudiant' },
      });
      assert.equal(sub.status, 201);
      assert.equal(sub.body.user.ecole.nom, "SUP'COM");
      const alt = await call('POST', '/auth/register', {
        body: { nom: 'Élève ENIT', email: 'eleve@enit.rnu.tn', motDePasse: '12345678', role: 'etudiant' },
      });
      assert.equal(alt.status, 201);
      assert.equal(alt.body.user.ecole.nom, 'ENIT');
    });

    test('inscription entreprise : fiche créée et visible tout de suite', async () => {
      const { status, body } = await call('POST', '/auth/register', {
        body: { nom: 'Startup Test', email: 'startup@demo.tn', motDePasse: '12345678', role: 'entreprise' },
      });
      assert.equal(status, 201);

      const company = await call('GET', '/company', { token: body.token });
      assert.equal(company.status, 200);
      assert.equal(company.body.valide, true);

      const list = await call('GET', '/companies');
      assert.ok(list.body.some((c) => c.nom === 'Startup Test'));
    });

    test('rôle admin refusé à l’inscription : 400', async () => {
      const { status } = await call('POST', '/auth/register', {
        body: { nom: 'Pirate', email: 'pirate@demo.tn', motDePasse: '12345678', role: 'admin' },
      });
      assert.equal(status, 400);
    });

    test('JSON invalide : 400 et non 500', async () => {
      const response = await fetch(`${api.base}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{ invalide',
      });
      assert.equal(response.status, 400);
    });
  });

  describe('offres publiques', () => {
    test('liste paginée, dates au format AAAA-MM-JJ', async () => {
      const { status, body } = await call('GET', '/offers?limit=50');
      assert.equal(status, 200);
      assert.equal(body.total, 13);
      for (const offer of body.items) {
        assert.match(offer.publieLe, /^\d{4}-\d{2}-\d{2}$/);
        assert.match(offer.dateLimite, /^\d{4}-\d{2}-\d{2}$/);
        assert.equal(offer.statut, undefined);
      }
    });

    test('nombre d’offres par entreprise : offres publiées seulement', async () => {
      const { body } = await call('GET', '/companies');
      const a = body.find((c) => c.id === 1);
      assert.equal(a.nbOffres, 3);
      assert.equal(a.nbAvis, 2);
    });
  });

  describe('cycle de vie d’une offre', () => {
    let offerId;

    test('création par l’entreprise : publiée immédiatement', async () => {
      const { status, body } = await call('POST', '/offers', { token: tokens.entreprise, body: OFFER });
      assert.equal(status, 201);
      assert.equal(body.statut, 'publiee');
      assert.match(body.publieLe, /^\d{4}-\d{2}-\d{2}$/);
      offerId = body.id;

      const pub = await call('GET', `/offers/${offerId}`);
      assert.equal(pub.status, 200, 'visible du public');
    });

    test('brouillon : invisible du public', async () => {
      const { status, body } = await call('POST', '/offers', { token: tokens.entreprise, body: { ...OFFER, brouillon: true } });
      assert.equal(status, 201);
      assert.equal(body.statut, 'brouillon');
      const pub = await call('GET', `/offers/${body.id}`);
      assert.equal(pub.status, 404);
      const own = await call('GET', `/offers/${body.id}`, { token: tokens.entreprise });
      assert.equal(own.status, 200, 'visible par son entreprise');
    });

    test('validation des champs : 400', async () => {
      const { status } = await call('POST', '/offers', {
        token: tokens.entreprise,
        body: { ...OFFER, niveau: 'Master' },
      });
      assert.equal(status, 400);
    });

    test('un étudiant ne peut pas créer d’offre : 403', async () => {
      const { status } = await call('POST', '/offers', { token: tokens.etudiant, body: OFFER });
      assert.equal(status, 403);
    });

    test('une école n’a aucun droit sur les offres : 403', async () => {
      const { status } = await call('PATCH', `/admin/offers/${offerId}`, {
        token: tokens.admin,
        body: { statut: 'rejetee' },
      });
      assert.equal(status, 403);
    });

    test('la plateforme retire l’offre ; une modification ne la republie pas', async () => {
      const list = await call('GET', '/admin/offers', { token: tokens.plateforme });
      assert.ok(list.body.some((o) => o.id === offerId));

      const { status, body } = await call('PATCH', `/admin/offers/${offerId}`, {
        token: tokens.plateforme,
        body: { statut: 'rejetee', motif: 'Spam' },
      });
      assert.equal(status, 200);
      assert.equal(body.statut, 'rejetee');
      assert.equal((await call('GET', `/offers/${offerId}`)).status, 404);

      const edit = await call('PUT', `/offers/${offerId}`, {
        token: tokens.entreprise,
        body: { ...OFFER, titre: 'Stage de test (modifié)' },
      });
      assert.equal(edit.status, 200);
      assert.equal(edit.body.statut, 'rejetee');

      const back = await call('PATCH', `/admin/offers/${offerId}`, {
        token: tokens.plateforme,
        body: { statut: 'publiee' },
      });
      assert.equal(back.body.statut, 'publiee');
    });

    test('une autre entreprise ne peut pas la modifier : 404', async () => {
      const other = await call('POST', '/auth/register', {
        body: { nom: 'Autre SA', email: 'autre@demo.tn', motDePasse: '12345678', role: 'entreprise' },
      });
      const { status } = await call('PUT', `/offers/${offerId}`, { token: other.body.token, body: OFFER });
      assert.equal(status, 404);
    });

    test('archivage', async () => {
      const { status } = await call('DELETE', `/offers/${offerId}`, { token: tokens.entreprise });
      assert.equal(status, 204);
      const mine = await call('GET', '/company/offers', { token: tokens.entreprise });
      assert.ok(!mine.body.some((o) => o.id === offerId));
    });
  });

  describe('candidatures : étudiant et entreprise', () => {
    let applicationId;

    test('l’étudiant postule (offre 1 de l’Entreprise A)', async () => {
      const { status, body } = await call('POST', '/applications', {
        token: tokens.etudiant,
        body: { offerId: 1, statut: 'envoyee' },
      });
      assert.equal(status, 201);
      assert.equal(body.ville, 'Tunis');
      assert.equal(body.mode, 'Hybride');
      assert.match(body.echeance, /^\d{4}-\d{2}-\d{2}$/);
      applicationId = body.id;

      const again = await call('POST', '/applications', {
        token: tokens.etudiant,
        body: { offerId: 1, statut: 'envoyee' },
      });
      assert.equal(again.status, 409);
    });

    test('l’entreprise voit le candidat, mais pas les offres « à postuler »', async () => {
      const { status, body } = await call('GET', '/company/applications', { token: tokens.entreprise });
      assert.equal(status, 200);
      const mine = body.find((a) => a.id === applicationId);
      assert.ok(mine);
      assert.equal(mine.etudiant.email, 'aziz@supcom.tn');
      assert.ok(body.every((a) => a.statut !== 'a_postuler'));
    });

    test('l’étudiant ne peut pas s’accepter lui-même : 400', async () => {
      const { status } = await call('PATCH', `/applications/${applicationId}`, {
        token: tokens.etudiant,
        body: { statut: 'acceptee' },
      });
      assert.equal(status, 400);
    });

    test('l’entreprise accepte ; l’étudiant ne peut plus déplacer la carte', async () => {
      const accepted = await call('PATCH', `/company/applications/${applicationId}`, {
        token: tokens.entreprise,
        body: { statut: 'acceptee' },
      });
      assert.equal(accepted.status, 200);
      assert.equal(accepted.body.statut, 'acceptee');

      const move = await call('PATCH', `/applications/${applicationId}`, {
        token: tokens.etudiant,
        body: { statut: 'envoyee' },
      });
      assert.equal(move.status, 409);
    });

    test('une entreprise ne peut pas traiter la candidature d’une autre : 404', async () => {
      // Candidature 5 : offre 7 (Entreprise D)
      const { status } = await call('PATCH', '/company/applications/5', {
        token: tokens.entreprise,
        body: { statut: 'refusee' },
      });
      assert.equal(status, 404);
    });
  });

  describe('avis et modération', () => {
    let reviewId;

    test('avis refusé sans candidature acceptée : 403', async () => {
      const { status } = await call('POST', '/companies/2/reviews', {
        token: tokens.etudiant,
        body: {
          notes: { encadrement: 5, missions: 5, apprentissage: 5, ambiance: 5, gratification: 5 },
          commentaire: 'Commentaire suffisamment long pour être valide.',
        },
      });
      assert.equal(status, 403);
    });

    test('avis accepté (candidature acceptée chez Entreprise F), en attente', async () => {
      const company = await call('GET', '/companies/6', { token: tokens.etudiant });
      assert.equal(company.body.peutDeposerAvis, true);

      const { status } = await call('POST', '/companies/6/reviews', {
        token: tokens.etudiant,
        body: {
          notes: { encadrement: 4, missions: 5, apprentissage: 5, ambiance: 4, gratification: 4 },
          commentaire: 'Très bon encadrement et une vraie mission cloud.',
          contexte: 'PFE 2026',
        },
      });
      assert.equal(status, 201);

      const pending = await call('GET', '/reviews', { token: tokens.admin });
      const review = pending.body.find((r) => r.companyId === 6);
      assert.ok(review);
      assert.equal(review.entreprise, 'Entreprise F');
      reviewId = review.id;

      // L'ENIT ne voit pas l'avis d'un étudiant de SUP'COM et ne peut pas le modérer.
      const enit = await call('GET', '/reviews', { token: tokens.enit });
      assert.ok(!enit.body.some((r) => r.id === reviewId));
      const forbidden = await call('PATCH', `/reviews/${reviewId}`, { token: tokens.enit, body: { statut: 'rejete' } });
      assert.equal(forbidden.status, 404);
    });

    test('publication par l’admin : modere_par et modere_le enregistrés', async () => {
      const { status, body } = await call('PATCH', `/reviews/${reviewId}`, {
        token: tokens.admin,
        body: { statut: 'publie' },
      });
      assert.equal(status, 200);
      assert.ok(body.modereLe);

      const company = await call('GET', '/companies/6');
      assert.equal(company.body.nbAvis, 1);
    });
  });

  describe('profil, CV et favoris', () => {
    let cvId;

    test('enregistrement du profil avec photo et CV', async () => {
      const { status, body } = await call('PUT', '/profile', {
        token: tokens.etudiant,
        body: {
          nom: 'Aziz Jebri',
          ecole: "SUP'COM",
          niveau: 'PFE',
          competences: 'Python, Angular, Python',
          langues: ['Français', 'Anglais'],
          photoDataUrl: PNG,
          cvDataUrl: PDF,
          cvName: 'cv-aziz.pdf',
        },
      });
      assert.equal(status, 200);
      assert.equal(body.ecole, "SUP'COM");
      assert.deepEqual(body.competences, ['Python', 'Angular']);
      assert.ok(body.photoDataUrl.startsWith('data:image/png;base64,'));
      assert.equal(body.cv.nom, 'cv-aziz.pdf');
      cvId = body.cv.id;
    });

    test('fichier refusé (type non autorisé) : 400', async () => {
      const { status } = await call('PUT', '/profile', {
        token: tokens.etudiant,
        body: { nom: 'Aziz Jebri', cvDataUrl: 'data:text/plain;base64,aGVsbG8=' },
      });
      assert.equal(status, 400);
    });

    test('CV : lisible par l’entreprise destinataire, refusé à une autre', async () => {
      const own = await call('GET', `/documents/${cvId}`, { token: tokens.entreprise });
      assert.equal(own.status, 200);
      assert.equal(own.headers.get('content-type'), 'application/pdf');

      const stranger = await call('POST', '/auth/register', {
        body: { nom: 'Curieuse SARL', email: 'curieuse@demo.tn', motDePasse: '12345678', role: 'entreprise' },
      });
      const denied = await call('GET', `/documents/${cvId}`, { token: stranger.body.token });
      assert.equal(denied.status, 403);
    });

    test('favoris : ajout idempotent, liste, retrait', async () => {
      const before = (await call('GET', '/favorites', { token: tokens.etudiant })).body;
      assert.equal((await call('PUT', '/favorites/3', { token: tokens.etudiant })).status, 204);
      assert.equal((await call('PUT', '/favorites/3', { token: tokens.etudiant })).status, 204);
      const during = (await call('GET', '/favorites', { token: tokens.etudiant })).body;
      assert.equal(during.length, before.length + 1);
      assert.equal(during[0], 3);
      assert.equal((await call('DELETE', '/favorites/3', { token: tokens.etudiant })).status, 204);
      assert.deepEqual((await call('GET', '/favorites', { token: tokens.etudiant })).body, before);
    });

    test('postuler joint le CV du profil ; l’entreprise reçoit une notification', async () => {
      const applied = await call('POST', '/applications', {
        token: tokens.etudiant,
        body: { offerId: 9, statut: 'envoyee' }, // était « à postuler » (offre de l'Entreprise A)
      });
      assert.equal(applied.status, 200);

      const received = await call('GET', '/company/applications?offerId=9', { token: tokens.entreprise });
      assert.equal(received.body[0].etudiant.cvDocumentId, cvId);

      const notes = await call('GET', '/notifications', { token: tokens.entreprise });
      assert.ok(notes.body.items.some((n) => n.message.includes('Jumeau numérique')));
    });
  });

  describe('notifications, alertes, recommandations', () => {
    test('l’étudiant est notifié quand l’entreprise change le statut', async () => {
      const list = await call('GET', '/notifications', { token: tokens.etudiant });
      assert.ok(list.body.items.some((n) => n.message.includes('accepté') && n.message.includes('Support réseau')));
      assert.ok(list.body.nonLues >= 1);

      assert.equal((await call('POST', '/notifications/tout-lu', { token: tokens.etudiant })).status, 204);
      const after = await call('GET', '/notifications', { token: tokens.etudiant });
      assert.equal(after.body.nonLues, 0);
    });

    test('alertes : création, offres correspondantes, désactivation, suppression', async () => {
      const bad = await call('POST', '/alerts', { token: tokens.etudiant, body: { nom: 'Vide', criteres: {} } });
      assert.equal(bad.status, 400);

      const created = await call('POST', '/alerts', {
        token: tokens.etudiant,
        body: { nom: 'PFE Tunis', criteres: { niveau: 'PFE', inconnu: 'x' } },
      });
      assert.equal(created.status, 201);
      assert.deepEqual(created.body.criteres, { niveau: 'PFE' });
      assert.ok(created.body.nbOffres >= 5);

      const off = await call('PATCH', `/alerts/${created.body.id}`, { token: tokens.etudiant, body: { active: false } });
      assert.equal(off.body.active, false);

      assert.equal((await call('DELETE', `/alerts/${created.body.id}`, { token: tokens.etudiant })).status, 204);
    });

    test('recommandations selon les compétences du profil', async () => {
      const { status, body } = await call('GET', '/me/recommandations', { token: tokens.etudiant });
      assert.equal(status, 200);
      assert.ok(body.items.length > 0);
      assert.ok(body.items.every((o) => o.score > 0 && Array.isArray(o.raisons)));
    });

    test('entreprises où déposer un avis', async () => {
      const { body } = await call('GET', '/me/avis-a-deposer', { token: tokens.etudiant });
      // Entreprise A (candidature acceptée pendant les tests), Entreprise F déjà évaluée.
      assert.ok(body.some((c) => c.nom === 'Entreprise A'));
      assert.ok(!body.some((c) => c.nom === 'Entreprise F'));
    });
  });

  describe('signalement et contact', () => {
    test('un utilisateur signale un avis ; seule l’école de l’auteur le voit et tranche', async () => {
      // Avis 1 : auteur Karim, étudiant de l'ENIT.
      const report = await call('POST', '/reviews/1/signaler', {
        token: tokens.entreprise,
        body: { motif: 'Informations inexactes sur la gratification.' },
      });
      assert.equal(report.status, 200);

      const enitCounts = await call('GET', '/reviews/compteurs', { token: tokens.enit });
      assert.equal(enitCounts.body.signale, 1);
      const supcomCounts = await call('GET', '/reviews/compteurs', { token: tokens.admin });
      assert.equal(supcomCounts.body.signale, 1); // seed : avis 2 (Sana, SUP'COM)

      const flagged = await call('GET', '/reviews?statut=signale', { token: tokens.enit });
      assert.ok(flagged.body.some((r) => r.id === 1 && r.motifSignalement));
      const notified = await call('GET', '/notifications', { token: tokens.enit });
      assert.ok(notified.body.items.some((n) => n.type === 'moderation'));

      const wrongSchool = await call('PATCH', '/reviews/1', { token: tokens.admin, body: { statut: 'rejete' } });
      assert.equal(wrongSchool.status, 404);

      const keep = await call('PATCH', '/reviews/1', { token: tokens.enit, body: { statut: 'publie' } });
      assert.equal(keep.body.signale, false);

      const all = await call('GET', '/reviews?statut=publie', { token: tokens.plateforme });
      assert.ok(all.body.length >= 7, 'la plateforme voit tous les avis');
    });

    test('formulaire de contact : validation puis enregistrement', async () => {
      const bad = await call('POST', '/contact', { body: { nom: 'A', email: 'x', sujet: '?', message: 'court' } });
      assert.equal(bad.status, 400);

      const ok = await call('POST', '/contact', {
        body: { nom: 'Leila', email: 'leila@exemple.tn', sujet: 'École partenaire', message: 'Notre école souhaite rejoindre Sillage.' },
      });
      assert.equal(ok.status, 201);

      const inbox = await call('GET', '/admin/messages', { token: tokens.plateforme });
      assert.ok(inbox.body.some((m) => m.nom === 'Leila' && !m.traite));
      const school = await call('GET', '/admin/messages', { token: tokens.admin });
      assert.equal(school.status, 403);
    });

    test('inscription avec e-mail institutionnel : école reconnue', async () => {
      const { body } = await call('POST', '/auth/register', {
        body: { nom: 'Ines Supcom', email: 'ines@supcom.tn', motDePasse: '12345678', role: 'etudiant' },
      });
      const profile = await call('GET', '/profile', { token: body.token });
      assert.equal(profile.body.ecole, "SUP'COM");
    });
  });

  describe('administration', () => {
    test('statistiques : école limitée à ses étudiants, plateforme globale', async () => {
      const { status, body } = await call('GET', '/admin/stats', { token: tokens.admin });
      assert.equal(status, 200);
      assert.equal(body.perimetre, 'ecole');
      assert.equal(body.ecole.nom, "SUP'COM");
      assert.deepEqual(Object.keys(body.utilisateurs), ['etudiant']);
      assert.ok(body.placement.taux >= 0 && body.placement.taux <= 100);
      assert.ok(Array.isArray(body.topEntreprises));

      const global = await call('GET', '/admin/stats', { token: tokens.plateforme });
      assert.equal(global.body.perimetre, 'plateforme');
      assert.ok(global.body.placement.etudiants > body.placement.etudiants);
    });

    test('annuaire public des écoles', async () => {
      const { status, body } = await call('GET', '/schools');
      assert.equal(status, 200);
      assert.deepEqual(body.map((s) => s.nom), ['ENIT', 'ESPRIT', 'INSAT', "SUP'COM"]);
      const supcom = body.find((s) => s.nom === "SUP'COM");
      assert.ok(supcom.domainesEmail.includes('supcom.tn'));
      assert.ok(supcom.nbEtudiants >= 4);
      const one = await call('GET', `/schools/${supcom.id}`);
      assert.equal(one.body.nom, "SUP'COM");
    });

    test('réservé à l’admin : 403 pour une entreprise', async () => {
      const { status } = await call('GET', '/admin/stats', { token: tokens.entreprise });
      assert.equal(status, 403);
    });

    test('une école n’a aucun droit sur les entreprises : 403', async () => {
      const { status } = await call('GET', '/admin/companies', { token: tokens.admin });
      assert.equal(status, 403);
    });

    test('la plateforme suspend une entreprise : elle sort de l’annuaire', async () => {
      const all = await call('GET', '/admin/companies', { token: tokens.plateforme });
      const startup = all.body.find((c) => c.nom === 'Startup Test');
      const { status } = await call('PATCH', `/admin/companies/${startup.id}`, {
        token: tokens.plateforme,
        body: { valide: false },
      });
      assert.equal(status, 200);
      const list = await call('GET', '/companies');
      assert.ok(!list.body.some((c) => c.id === startup.id));
    });

    test('une école ne liste que ses étudiants', async () => {
      const { body } = await call('GET', '/admin/users', { token: tokens.admin });
      assert.ok(body.length > 0);
      assert.ok(body.every((u) => u.role === 'etudiant' && u.ecole === "SUP'COM"));
      const admins = await call('GET', '/admin/users?role=admin', { token: tokens.admin });
      assert.equal(admins.body.length, 0);
    });

    test('désactivation d’un compte : connexion et jeton refusés', async () => {
      const users = await call('GET', '/admin/users?role=etudiant', { token: tokens.admin });
      const target = users.body.find((u) => u.email === 'nouveau@supcom.tn');
      const login = await call('POST', '/auth/login', {
        body: { email: 'nouveau@supcom.tn', motDePasse: '12345678' },
      });

      const otherSchool = await call('PATCH', `/admin/users/${target.id}`, {
        token: tokens.enit,
        body: { actif: false },
      });
      assert.equal(otherSchool.status, 404, 'l’ENIT ne gère pas un étudiant de SUP’COM');

      const { status } = await call('PATCH', `/admin/users/${target.id}`, {
        token: tokens.admin,
        body: { actif: false },
      });
      assert.equal(status, 200);

      const relog = await call('POST', '/auth/login', {
        body: { email: 'nouveau@supcom.tn', motDePasse: '12345678' },
      });
      assert.equal(relog.status, 403);

      const me = await call('GET', '/auth/me', { token: login.body.token });
      assert.equal(me.status, 401);
    });

    test('l’admin ne peut pas se désactiver lui-même : 400', async () => {
      const me = await call('GET', '/auth/me', { token: tokens.plateforme });
      const { status } = await call('PATCH', `/admin/users/${me.body.id}`, {
        token: tokens.plateforme,
        body: { actif: false },
      });
      assert.equal(status, 400);
    });
  });
});

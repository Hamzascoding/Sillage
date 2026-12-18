-- =====================================================================
-- Sillage : données de démonstration
-- Reprises du fichier JSON d'origine (db.json) du projet.
-- À exécuter après schema.sql.
--
-- Dates : décalées par rapport à CURRENT_DATE (référence d'origine : 2026-11-10)
-- pour que les offres restent ouvertes le jour de la démonstration.
--
-- Comptes (mot de passe) :
--   etudiant    aziz@supcom.tn        demo1234        (SUP'COM)
--   etudiant    yasmine@supcom.tn     demo1234        (SUP'COM)
--   etudiant    amine@enit.utm.tn     demo1234        (ENIT)
--   école       admin@demo.tn         admin1234       (SUP'COM : ses étudiants et leurs avis)
--   école       admin@enit.utm.tn     ecole1234       (ENIT)
--   école       admin@insat.ucar.tn   ecole1234       (INSAT)
--   école       admin@esprit.tn       ecole1234       (ESPRIT)
--   plateforme  plateforme@demo.tn    plateforme1234  (offres, entreprises, messages)
--   entreprise  entreprise@demo.tn    entreprise1234  (Entreprise A)
-- Anciens stagiaires auteurs des avis (demo1234) : karim@enit.utm.tn,
-- sana@supcom.tn, rania@insat.ucar.tn, omar@esprit.tn, hela@enit.utm.tn,
-- yassine@supcom.tn, nour@supcom.tn.
-- =====================================================================

SET client_min_messages = warning;

BEGIN;

-- ---------------------------------------------------------------- schools
INSERT INTO schools (id, nom, type, description, domaines, ville, site_web, email_domaine, domaines_email) VALUES
 (1, 'SUP''COM', 'ecole', 'École Supérieure des Communications de Tunis.',
     '{Télécommunications,Réseaux,Informatique}', 'Ariana', 'https://www.supcom.tn', 'supcom.tn', '{supcom.tn}'),
 (2, 'ENIT', 'ecole', 'École Nationale d''Ingénieurs de Tunis.',
     '{Génie civil,Génie électrique,Informatique,Génie industriel}', 'Tunis', 'https://enit.rnu.tn', 'enit.utm.tn', '{enit.utm.tn,enit.rnu.tn}'),
 (3, 'INSAT', 'institut', 'Institut National des Sciences Appliquées et de Technologie.',
     '{Génie logiciel,Réseaux,Électronique,Biologie industrielle}', 'Tunis', 'https://insat.rnu.tn', 'insat.ucar.tn', '{insat.ucar.tn,insat.rnu.tn}'),
 (4, 'ESPRIT', 'ecole', 'École supérieure privée d''ingénierie et de technologies.',
     '{Informatique,Télécommunications,Génie civil}', 'Ariana', 'https://esprit.tn', 'esprit.tn', '{esprit.tn}');

-- -------------------------------------------------------------- companies
INSERT INTO companies (id, nom, secteur, ville, taille, description, valide) VALUES
 (1, 'Entreprise A', 'Télécoms & réseaux', 'Tunis', '250 collaborateurs', 'Services réseau : exploitation, supervision et support technique pour des clients professionnels.', true),
 (2, 'Entreprise B', 'Data & IA', 'Tunis', '120 collaborateurs', 'Plateformes de données et modèles d’apprentissage automatique pour des clients industriels.', true),
 (3, 'Entreprise C', 'Industrie 4.0 & IoT', 'Sfax', '80 collaborateurs', 'Solutions IoT de supervision d’usines et de bâtiments connectés.', true),
 (4, 'Entreprise D', 'Cybersécurité', 'Tunis', '60 collaborateurs', 'Audit de sécurité, centre opérationnel de sécurité (SOC) et conseil.', true),
 (5, 'Entreprise E', 'Banque & fintech', 'Tunis', '400 collaborateurs', 'Services bancaires numériques et paiement mobile.', true),
 (6, 'Entreprise F', 'Logiciel & cloud', 'Ariana', '150 collaborateurs', 'Éditeur de logiciels métiers hébergés dans le cloud.', true);

-- ------------------------------------------------------------------ users
INSERT INTO users (id, nom, email, password_hash, role, company_id, school_id, email_verifie, cree_le) VALUES
 (1, 'Aziz Jebri', 'aziz@supcom.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 1, true, '2026-09-01T08:00:00.000Z'),
 (2, 'Administration SUP''COM', 'admin@demo.tn', '$2a$10$1urN/Z4e1XZuIuhrTQ4PK.lnY9z/nCdyCXApX3yfHdd2IIb5fc7f2', 'admin', NULL, 1, true, '2026-09-01T08:00:00.000Z'),
 (3, 'Entreprise A', 'entreprise@demo.tn', '$2a$10$bNnN1TEXE2AU6.DC1l7SU.FVFnwDtew32nh1bjAh/t8NY/gSb6l9u', 'entreprise', 1, NULL, true, '2026-09-01T08:00:00.000Z'),
 (4, 'Karim Saidi', 'karim@enit.utm.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 2, true, '2026-09-01T08:00:00.000Z'),
 (5, 'Sana Trabelsi', 'sana@supcom.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 1, true, '2026-09-01T08:00:00.000Z'),
 (6, 'Rania Mansour', 'rania@insat.ucar.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 3, true, '2026-09-01T08:00:00.000Z'),
 (7, 'Omar Laabidi', 'omar@esprit.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 4, true, '2026-09-01T08:00:00.000Z'),
 (8, 'Hela Ben Salem', 'hela@enit.utm.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 2, true, '2026-09-01T08:00:00.000Z'),
 (9, 'Yassine Kefi', 'yassine@supcom.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 1, true, '2026-09-01T08:00:00.000Z'),
 (10, 'Nour Amri', 'nour@supcom.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 1, true, '2026-09-01T08:00:00.000Z'),
 (11, 'Yasmine Gharbi', 'yasmine@supcom.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 1, true, '2026-09-01T08:00:00.000Z'),
 (12, 'Amine Chaabane', 'amine@enit.utm.tn', '$2a$10$eCgL4KdAmMxMjdgD76grL.3h7o2AtnUYAEI8R2eQ3vEJZGH.gEXnq', 'etudiant', NULL, 2, true, '2026-09-01T08:00:00.000Z'),
 (13, 'Administration Sillage', 'plateforme@demo.tn', '$2a$10$V7dYUyNIHIiMCBZqlzana.LiUNCpzon.8b8h5zOmenO5E.y.SvsAG', 'admin', NULL, NULL, true, '2026-09-01T08:00:00.000Z'),
 (14, 'Administration ENIT', 'admin@enit.utm.tn', '$2a$10$c9ufbqYrkaR.vsSCzLmroeme8MjUTTMg82Qhm7ZlnuWoMnj6rLzZu', 'admin', NULL, 2, true, '2026-09-01T08:00:00.000Z'),
 (15, 'Administration INSAT', 'admin@insat.ucar.tn', '$2a$10$c9ufbqYrkaR.vsSCzLmroeme8MjUTTMg82Qhm7ZlnuWoMnj6rLzZu', 'admin', NULL, 3, true, '2026-09-01T08:00:00.000Z'),
 (16, 'Administration ESPRIT', 'admin@esprit.tn', '$2a$10$c9ufbqYrkaR.vsSCzLmroeme8MjUTTMg82Qhm7ZlnuWoMnj6rLzZu', 'admin', NULL, 4, true, '2026-09-01T08:00:00.000Z');

-- ----------------------------------------------------------------- offers
INSERT INTO offers (id, company_id, type, titre, niveau, mode, ville, duree_semaines, remunere, statut, publie_le, date_limite, description, missions, profil) VALUES
 (1, 1, 'Formation humaine', 'Support réseau & NOC', '1re année', 'Hybride', 'Tunis', 6, true, 'publiee',
     CURRENT_DATE - 13, CURRENT_DATE + 5,
     'Surveillance et support de premier niveau d’un réseau d’entreprise, au sein d’une équipe d’exploitation.',
     ARRAY['Suivre les alarmes et ouvrir les tickets', 'Documenter les incidents courants']::text[],
     ARRAY['1re année', 'Notions de réseaux appréciées']::text[]),
 (2, 6, 'Formation humaine', 'Développement web Angular', '1re année', 'Hybride', 'Ariana', 8, true, 'publiee',
     CURRENT_DATE - 8, CURRENT_DATE + 20,
     'Participation au développement d’une interface web pour un logiciel métier.',
     ARRAY['Créer des composants d’interface', 'Corriger des anomalies simples']::text[],
     ARRAY['1re année', 'Bases de HTML, CSS et JavaScript']::text[]),
 (3, 2, 'Formation humaine', 'Analyse de données', '1re année', 'Sur site', 'Tunis', 5, false, 'publiee',
     CURRENT_DATE - 21, CURRENT_DATE + 25,
     'Découverte du métier de data analyst : nettoyage de données et tableaux de bord.',
     ARRAY['Nettoyer des jeux de données', 'Produire des graphiques de suivi']::text[],
     ARRAY['1re année', 'Curiosité pour les données']::text[]),
 (4, 1, 'Stage d’ingénieur', 'Optimisation radio 5G', '2e année', 'Sur site', 'Tunis', 8, true, 'publiee',
     CURRENT_DATE - 16, CURRENT_DATE + 10,
     'Analyse de mesures radio et proposition d’optimisations de paramètres.',
     ARRAY['Analyser des indicateurs de performance', 'Proposer des réglages de paramètres']::text[],
     ARRAY['2e année', 'Bases de transmission radio']::text[]),
 (5, 2, 'Stage d’ingénieur', 'Pipeline de données temps réel', '2e année', 'Hybride', 'Tunis', 10, true, 'publiee',
     CURRENT_DATE - 7, CURRENT_DATE + 30,
     'Conception d’un pipeline de traitement de flux de données.',
     ARRAY['Ingérer des flux de données', 'Mettre en place la supervision du pipeline']::text[],
     ARRAY['2e année', 'Python ou Java']::text[]),
 (6, 3, 'Stage d’ingénieur', 'Supervision IoT industrielle', '2e année', 'Sur site', 'Sfax', 8, false, 'publiee',
     CURRENT_DATE - 26, CURRENT_DATE + 15,
     'Mise en place d’un tableau de bord de supervision de capteurs en usine.',
     ARRAY['Collecter les mesures de capteurs', 'Afficher les alertes sur un tableau de bord']::text[],
     ARRAY['2e année', 'Électronique ou réseaux']::text[]),
 (7, 4, 'PFE', 'SOC et détection d’intrusions', 'PFE', 'Hybride', 'Tunis', 24, true, 'publiee',
     CURRENT_DATE - 5, CURRENT_DATE + 40,
     'Conception de règles de détection d’intrusions pour un centre opérationnel de sécurité.',
     ARRAY['Écrire des règles de détection', 'Évaluer les faux positifs']::text[],
     ARRAY['3e année', 'Option cybersécurité ou réseaux']::text[]),
 (8, 2, 'PFE', 'MLOps et supervision de modèles', 'PFE', 'Hybride', 'Tunis', 24, true, 'publiee',
     CURRENT_DATE - 4, CURRENT_DATE + 61,
     'Industrialisation et supervision de modèles d’apprentissage automatique en production.',
     ARRAY['Automatiser le déploiement de modèles', 'Surveiller la dérive des données']::text[],
     ARRAY['3e année', 'Python, notions de DevOps']::text[]),
 (9, 1, 'PFE', 'Jumeau numérique de réseau', 'PFE', 'Sur site', 'Tunis', 20, true, 'publiee',
     CURRENT_DATE - 11, CURRENT_DATE + 50,
     'Modélisation d’un réseau pour simuler des pannes et des évolutions.',
     ARRAY['Modéliser la topologie du réseau', 'Simuler des scénarios de panne']::text[],
     ARRAY['3e année', 'Réseaux et modélisation']::text[]),
 (10, 5, 'PFE', 'Microservices bancaires', 'PFE', 'À distance', 'Tunis', 22, true, 'publiee',
     CURRENT_DATE - 19, CURRENT_DATE + 66,
     'Conception de microservices pour des opérations de paiement.',
     ARRAY['Concevoir des API sécurisées', 'Mettre en place des tests automatisés']::text[],
     ARRAY['3e année', 'Java ou Node.js']::text[]),
 (11, 3, 'PFE', 'Vision par ordinateur', 'PFE', 'Sur site', 'Sfax', 24, true, 'publiee',
     CURRENT_DATE - 23, CURRENT_DATE + 35,
     'Détection de défauts sur une ligne de production par analyse d’images.',
     ARRAY['Constituer un jeu de données d’images', 'Entraîner et évaluer un modèle']::text[],
     ARRAY['3e année', 'Python, notions d’apprentissage automatique']::text[]),
 (12, 6, 'PFE', 'Plateforme cloud multi-locataire', 'PFE', 'Hybride', 'Ariana', 24, true, 'publiee',
     CURRENT_DATE - 2, CURRENT_DATE + 56,
     'Architecture d’une plateforme logicielle partagée entre plusieurs clients.',
     ARRAY['Isoler les données par client', 'Automatiser le déploiement']::text[],
     ARRAY['3e année', 'Cloud et bases de données']::text[]),
 (13, 4, 'Stage d’ingénieur', 'Sécurité des applications web', '2e année', 'À distance', 'Tunis', 6, false, 'publiee',
     CURRENT_DATE - 6, CURRENT_DATE + 18,
     'Tests d’intrusion sur des applications web de démonstration.',
     ARRAY['Réaliser des tests de vulnérabilité', 'Rédiger un rapport de recommandations']::text[],
     ARRAY['2e année', 'Bases du web et de la sécurité']::text[]);

-- ----------------------------------------------------------- applications
INSERT INTO applications (id, user_id, offer_id, statut, cree_le, maj_le) VALUES
 (1, 1, 9, 'a_postuler', now() - interval '8 days', now() - interval '8 days'),
 (2, 1, 6, 'a_postuler', now() - interval '8 days', now() - interval '8 days'),
 (3, 1, 5, 'envoyee', now() - interval '8 days', now() - interval '8 days'),
 (4, 1, 4, 'envoyee', now() - interval '6 days', now() - interval '6 days'),
 (5, 1, 7, 'entretien', now() - interval '13 days', now() - interval '13 days'),
 (6, 1, 8, 'entretien', now() - interval '11 days', now() - interval '11 days'),
 (7, 1, 12, 'acceptee', now() - interval '26 days', now() - interval '26 days'),
 (8, 1, 10, 'refusee', now() - interval '36 days', now() - interval '36 days'),
 (9, 1, 11, 'refusee', now() - interval '35 days', now() - interval '35 days');

-- ---------------------------------------------------------------- reviews
-- Avis d'anciens stagiaires (sans compte dans la démo : user_id NULL).
INSERT INTO reviews (id, company_id, user_id, auteur, contexte,
                     note_encadrement, note_missions, note_apprentissage, note_ambiance, note_gratification,
                     commentaire, statut, modere_par, modere_le, verifie, cree_le) VALUES
 (1, 1, NULL, 'Karim S.', 'Stage d’ingénieur 2026',
     4, 4, 5, 4, 3,
     'Équipe accueillante, missions variées, gratification correcte.', 'publie', 2, '2026-09-12T10:00:00.000Z', true, '2026-09-12T10:00:00.000Z'),
 (2, 1, NULL, 'Sana T.', 'Formation humaine 2026',
     5, 4, 4, 5, 3,
     'Bonne première expérience : on m’a expliqué le réseau pas à pas.', 'publie', 2, '2026-09-20T10:00:00.000Z', true, '2026-09-20T10:00:00.000Z'),
 (3, 2, NULL, 'Rania M.', 'PFE 2026 · Data engineering',
     5, 4, 5, 4, 4,
     'Tuteur disponible, vraie mission en production, soutenance bien préparée.', 'publie', 2, '2026-09-28T10:00:00.000Z', true, '2026-09-28T10:00:00.000Z'),
 (4, 2, NULL, 'Omar L.', 'Stage d’ingénieur 2025',
     4, 4, 4, 4, 4,
     'Sujet clair dès le départ et retours réguliers du tuteur.', 'publie', 2, '2026-08-30T10:00:00.000Z', true, '2026-08-30T10:00:00.000Z'),
 (5, 3, NULL, 'Hela B.', 'PFE 2025 · IoT',
     3, 4, 3, 4, 3,
     'Sujet intéressant, mais encadrement irrégulier.', 'publie', 2, '2026-07-14T10:00:00.000Z', true, '2026-07-14T10:00:00.000Z'),
 (6, 4, NULL, 'Yassine K.', 'PFE 2026 · Sécurité',
     5, 5, 5, 4, 4,
     'Équipe très pédagogue, accès à de vrais outils de supervision.', 'publie', 2, '2026-10-02T10:00:00.000Z', true, '2026-10-02T10:00:00.000Z'),
 (7, 5, NULL, 'Nour A.', 'Stage d’ingénieur 2026',
     4, 3, 4, 4, 4,
     'Avis en attente de modération (exemple).', 'en_attente', NULL, NULL, true, '2026-11-01T10:00:00.000Z');

-- =====================================================================
-- Compléments de démonstration (absents de db.json) : profil, file de
-- modération, signalement, favoris, alertes et notifications.
-- =====================================================================

INSERT INTO student_profiles (user_id, school_id, formation, specialite, niveau, annee_universitaire, ville, description, competences, langues) VALUES
 (1, 1, 'Cycle ingénieur', 'Réseaux et cloud', 'PFE', '2026/2027', 'Ariana',
     'Élève-ingénieur en dernière année, intéressé par le cloud, les réseaux et l''automatisation.',
     '{Python,Angular,Docker,Linux,SQL}', '["Arabe", "Français", "Anglais"]'),
 (11, 1, 'Cycle ingénieur', 'Data science', '2e année', '2026/2027', 'Tunis',
     'Passionnée par l''analyse de données et la visualisation.',
     '{Python,SQL,Pandas,Power BI}', '["Arabe", "Français", "Anglais"]'),
 (12, 2, 'Cycle ingénieur', 'Génie électrique', '2e année', '2026/2027', 'Tunis',
     'Intéressé par l''IoT industriel et les systèmes embarqués.',
     '{C,Python,IoT,Linux}', '["Arabe", "Français"]');
INSERT INTO student_profiles (user_id, school_id, niveau)
SELECT id, school_id, 'PFE' FROM users WHERE id BETWEEN 4 AND 10;

-- Offre soumise par l'Entreprise C, en attente de modération par la plateforme.
INSERT INTO offers (id, company_id, type, titre, niveau, mode, ville, duree_semaines, remunere, statut, publie_le, date_limite, description, missions, profil) VALUES
 (14, 3, 'PFE', 'Maintenance prédictive par capteurs IoT', 'PFE', 'Hybride', 'Sfax', 24, true, 'en_attente',
     NULL, CURRENT_DATE + 50,
     'Prédire les pannes de machines à partir des mesures de capteurs vibratoires.',
     ARRAY['Collecter et nettoyer les mesures', 'Entraîner un modèle de détection de pannes']::text[],
     ARRAY['3e année', 'Python, notions d’IoT']::text[]);

-- Avis signalé (reste publié jusqu'à la décision de l'école).
-- Chaque avis est relié à son auteur (ancien stagiaire) et à sa candidature
-- acceptée : l'école de l'auteur modère l'avis.
INSERT INTO applications (id, user_id, offer_id, statut, cree_le, maj_le) VALUES
 (10, 4, 1, 'acceptee', '2026-03-01T09:00:00Z', '2026-03-20T09:00:00Z'),
 (11, 5, 4, 'acceptee', '2026-03-02T09:00:00Z', '2026-03-21T09:00:00Z'),
 (12, 6, 3, 'acceptee', '2026-02-10T09:00:00Z', '2026-03-01T09:00:00Z'),
 (13, 7, 5, 'acceptee', '2025-03-05T09:00:00Z', '2025-03-25T09:00:00Z'),
 (14, 8, 6, 'acceptee', '2025-02-01T09:00:00Z', '2025-02-20T09:00:00Z'),
 (15, 9, 7, 'acceptee', '2026-02-15T09:00:00Z', '2026-03-05T09:00:00Z'),
 (16, 10, 10, 'acceptee', '2026-03-10T09:00:00Z', '2026-04-01T09:00:00Z'),
 (17, 11, 8, 'envoyee', now() - interval '5 days', now() - interval '5 days'),
 (18, 11, 3, 'entretien', now() - interval '12 days', now() - interval '3 days'),
 (19, 12, 6, 'envoyee', now() - interval '4 days', now() - interval '4 days'),
 (20, 12, 11, 'refusee', now() - interval '20 days', now() - interval '9 days');

UPDATE reviews r SET user_id = v.user_id, application_id = v.app_id
FROM (VALUES (1, 4, 10), (2, 5, 11), (3, 6, 12), (4, 7, 13), (5, 8, 14), (6, 9, 15), (7, 10, 16))
     AS v(review_id, user_id, app_id)
WHERE r.id = v.review_id;

-- Avis signalé (reste publié jusqu'à la décision de l'école de l'auteur, SUP'COM).
UPDATE reviews
SET signale = true, motif_signalement = 'Avis trop court, sans détail sur le stage.',
    signale_par = 3, signale_le = now() - interval '1 day'
WHERE id = 2;

INSERT INTO favorites (user_id, offer_id) VALUES (1, 8), (1, 12);

INSERT INTO alerts (user_id, nom, criteres, cree_le) VALUES
 (1, 'PFE en hybride', '{"niveau":"PFE","mode":"Hybride"}', now() - interval '20 days'),
 (1, 'Data rémunéré', '{"q":"données","remunere":true}', now() - interval '10 days');

INSERT INTO notifications (user_id, type, message, lien, lu, cree_le) VALUES
 (1, 'candidature', 'Entreprise D vous propose un entretien pour « SOC et détection d’intrusions ».', '/suivi', false, now() - interval '2 days'),
 (1, 'candidature', 'Votre candidature « Plateforme cloud multi-locataire » a été acceptée par Entreprise F.', '/suivi', true, now() - interval '20 days'),
 (3, 'candidature', 'Nouvelle candidature d’Aziz Jebri pour « Optimisation radio 5G ».', '/espace-entreprise/candidatures', false, now() - interval '6 days'),
 (2, 'moderation', 'Un avis d’un de vos étudiants a été signalé (Entreprise A).', '/ecole/avis?onglet=signale', false, now() - interval '1 day'),
 (2, 'inscription', 'Nouvel étudiant inscrit avec l’adresse de votre école : Yasmine Gharbi (yasmine@supcom.tn).', '/ecole/utilisateurs', false, now() - interval '3 days'),
 (13, 'moderation', 'Nouvelle offre à modérer : « Maintenance prédictive par capteurs IoT ».', '/ecole/offres', false, now() - interval '2 days');

-- Recale les compteurs d'identifiants après les insertions à id explicite.
SELECT setval(pg_get_serial_sequence('schools', 'id'),      (SELECT MAX(id) FROM schools));
SELECT setval(pg_get_serial_sequence('companies', 'id'),    (SELECT MAX(id) FROM companies));
SELECT setval(pg_get_serial_sequence('users', 'id'),        (SELECT MAX(id) FROM users));
SELECT setval(pg_get_serial_sequence('offers', 'id'),       (SELECT MAX(id) FROM offers));
SELECT setval(pg_get_serial_sequence('applications', 'id'), (SELECT MAX(id) FROM applications));
SELECT setval(pg_get_serial_sequence('reviews', 'id'),      (SELECT MAX(id) FROM reviews));
SELECT setval(pg_get_serial_sequence('alerts', 'id'),       (SELECT MAX(id) FROM alerts));
SELECT setval(pg_get_serial_sequence('notifications', 'id'), (SELECT MAX(id) FROM notifications));

COMMIT;

import { Page, expect, test } from '@playwright/test';

/**
 * Parcours complet de la démonstration, un bloc par type de compte.
 * Les données créées portent un suffixe unique : le test peut être relancé
 * sans remettre la base à zéro.
 */

const RUN = Date.now().toString(36);
const STUDENT = { nom: `Étudiant E2E ${RUN}`, email: `e2e.${RUN}@supcom.tn`, motDePasse: 'e2e-secret-1' };
const OFFER_TITLE = `Stage E2E ${RUN}`;

async function login(page: Page, email: string, motDePasse: string): Promise<void> {
  await page.goto('/connexion');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(motDePasse);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).not.toHaveURL(/connexion/);
}

async function logout(page: Page): Promise<void> {
  await page.evaluate(() => localStorage.clear());
}

test.describe.configure({ mode: 'serial' });

test.describe('visiteur', () => {
  test('consulte les offres, les entreprises et les écoles', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Offres' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Offres de stage et de PFE');
    await page.getByLabel('Recherche').fill('cloud');
    await expect(page.getByRole('link', { name: 'Plateforme cloud multi-locataire' }).first()).toBeVisible();

    await page.goto('/ecoles');
    for (const nom of ['ENIT', 'ESPRIT', 'INSAT', "SUP'COM"]) {
      await expect(page.getByRole('heading', { name: nom, exact: true })).toBeVisible();
    }
    await expect(page.getByText('@supcom.tn').first()).toBeVisible();
  });

  test('ne peut pas créer de compte étudiant avec une adresse personnelle', async ({ page }) => {
    await page.goto('/connexion?mode=inscription');
    await page.getByLabel(/Nom/).fill('Visiteur Test');
    await page.locator('#reg-email').fill(`visiteur.${RUN}@gmail.com`);
    await page.locator('#reg-mdp').fill('12345678');
    await page.getByRole('button', { name: /Créer mon compte/ }).click();
    await expect(page.getByText(/Utilisez l’adresse e-mail fournie par votre école/)).toBeVisible();
  });
});

test.describe('interface', () => {
  test('les liens Connexion et S’inscrire de l’en-tête changent le formulaire', async ({ page }) => {
    await page.goto('/connexion');
    const header = page.locator('header');
    await header.getByRole('link', { name: 'S’inscrire' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Créer un compte');
    await header.getByRole('link', { name: 'Connexion' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Se connecter');
  });

  test('un compte de démonstration remplit le formulaire', async ({ page }) => {
    await page.goto('/connexion');
    await page.getByRole('button', { name: /entreprise@demo\.tn/ }).click();
    await expect(page.getByLabel('Adresse e-mail')).toHaveValue('entreprise@demo.tn');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL(/espace-entreprise/);
    await logout(page);
  });

  test('passe le site en anglais puis revient en français', async ({ page }) => {
    await page.goto('/offres');
    await page.getByRole('button', { name: 'EN', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Internship and final-year project offers');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Internship and final-year project offers');
    await page.getByRole('button', { name: 'FR', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Offres de stage et de PFE');
  });
});

test.describe('étudiant', () => {
  test('s’inscrit avec l’adresse de son école et postule', async ({ page }) => {
    await page.goto('/connexion?mode=inscription');
    await page.getByLabel(/Nom/).fill(STUDENT.nom);
    await page.locator('#reg-email').fill(STUDENT.email);
    await page.locator('#reg-mdp').fill(STUDENT.motDePasse);
    await page.getByRole('button', { name: /Créer mon compte/ }).click();
    await expect(page).toHaveURL(/\/etudiant$/);

    // Offre 1 : Support réseau & NOC, Entreprise A.
    await page.goto('/offres/1');
    await page.getByRole('button', { name: 'Postuler' }).click();
    await page.getByRole('region', { name: 'Confirmer la candidature' }).getByRole('button', { name: 'Envoyer' }).click();

    await page.goto('/suivi');
    const card = page.locator('article', { hasText: 'Support réseau & NOC' });
    await expect(card.getByText('Envoyée', { exact: true })).toBeVisible();
    await logout(page);
  });
});

test.describe('entreprise', () => {
  test('publie une offre visible tout de suite', async ({ page }) => {
    await login(page, 'entreprise@demo.tn', 'entreprise1234');
    await page.goto('/espace-entreprise/nouvelle-offre');
    await page.getByLabel('Titre du sujet *').fill(OFFER_TITLE);
    const limit = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    await page.getByLabel('Date limite de candidature *').fill(limit);
    await page.getByLabel('Contexte et objectif *').fill('Offre créée par le test de bout en bout de Sillage.');
    await page.getByLabel('Missions 1').fill('Vérifier le parcours complet');
    await page.getByLabel('Profil recherché 1').fill('Curiosité');
    await page.getByRole('button', { name: 'Publier l’offre' }).click();
    await expect(page).toHaveURL(/espace-entreprise\/offres$/);

    await logout(page);
    await page.goto(`/offres?q=${encodeURIComponent(OFFER_TITLE)}`);
    await expect(page.getByRole('link', { name: OFFER_TITLE })).toBeVisible();
  });

  test('propose un entretien au nouvel étudiant', async ({ page }) => {
    await login(page, 'entreprise@demo.tn', 'entreprise1234');
    await page.goto('/espace-entreprise/candidatures');
    await page.getByLabel(`Décision pour ${STUDENT.nom}`).selectOption('entretien');
    await expect(page.locator('tr', { hasText: STUDENT.nom }).getByText('Entretien', { exact: true })).toBeVisible();
    await logout(page);
  });
});

test.describe('école', () => {
  test('voit uniquement ses étudiants et est prévenue de l’inscription', async ({ page }) => {
    await login(page, 'admin@demo.tn', 'admin1234');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("Tableau de bord · SUP'COM");

    await page.goto('/ecole/utilisateurs');
    await expect(page.getByText(STUDENT.email)).toBeVisible();
    await expect(page.getByText('amine@enit.utm.tn')).toHaveCount(0); // étudiant de l'ENIT

    await page.getByRole('button', { name: /Notifications/ }).click();
    await expect(page.getByText(STUDENT.email).last()).toBeVisible();
  });

  test('n’a pas accès à la gestion des offres', async ({ page }) => {
    await login(page, 'admin@demo.tn', 'admin1234');
    await page.goto('/ecole/offres');
    await expect(page).toHaveURL(/\/ecole$/);
    await logout(page);
  });
});

test.describe('administration du site', () => {
  test('retire une offre : elle disparaît du site', async ({ page }) => {
    await login(page, 'plateforme@demo.tn', 'plateforme1234');
    await page.goto('/ecole/offres');
    const card = page.locator('article', { hasText: OFFER_TITLE });
    await card.getByPlaceholder(/Motif du retrait/).fill('Offre de test');
    await card.getByRole('button', { name: 'Retirer du site' }).click();
    await expect(page.getByRole('status')).toContainText('retirée du site');

    await logout(page);
    await page.goto(`/offres?q=${encodeURIComponent(OFFER_TITLE)}`);
    await expect(page.getByText('Aucune offre ne correspond')).toBeVisible();
  });
});

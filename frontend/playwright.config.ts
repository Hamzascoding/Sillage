import { defineConfig, devices } from '@playwright/test';

/**
 * Tests de bout en bout (navigateur) : un parcours par type de compte.
 * Prérequis : base remise à zéro (`npm run db:reset` dans backend),
 * API démarrée (port 3000) et front démarré (`npm start`, port 4200).
 * Lancement : `npm run e2e` (première fois : `npx playwright install chromium`).
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env['E2E_BASE_URL'] ?? 'http://localhost:4200',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    launchOptions: process.env['CHROME_PATH'] ? { executablePath: process.env['CHROME_PATH'] } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});

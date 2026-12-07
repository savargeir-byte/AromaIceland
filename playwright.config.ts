import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against a PRODUCTION build (`next build && next start`).
 *
 *   E2E_BASE_URL   default http://localhost:3418 (started automatically if not running)
 *   PLAYWRIGHT_CHANNEL  e.g. "msedge" or "chrome" to use an installed browser
 *                       (useful where the Playwright browser download is blocked)
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3418';
const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;
const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(baseURL);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e-results.json' }]],
  use: {
    baseURL,
    channel,
    trace: 'retain-on-failure',
    locale: 'is-IS',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel }, testMatch: /(navigation|responsive|bag|catalog)\.spec\.ts/ },
  ],
  // Start a local production server only when testing localhost; a deployed
  // site (E2E_BASE_URL=https://…) is tested as-is.
  webServer: isLocal
    ? { command: 'npx next start -p 3418', url: baseURL, reuseExistingServer: true, timeout: 120_000 }
    : undefined,
});

import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run against a PRODUCTION build (`next build && next start`).
 *
 *   E2E_BASE_URL   default http://localhost:3418 (started automatically if not running)
 *   PLAYWRIGHT_CHANNEL  e.g. "msedge" or "chrome" to use an installed browser
 *                       (useful where the Playwright browser download is blocked)
 *
 * The "fixtures" project runs tests/e2e/fixtures.spec.ts against a separate local
 * dev server on port 3419 with E2E_FIXTURES=1: the neutral fixture catalog
 * (src/lib/content/e2e-fixtures.ts) with states the real catalog lacks (sold out,
 * scheduled / ended sales, hidden and archived categories). The guard keeps it off
 * Vercel and the production site. Skipped when E2E_BASE_URL points at a deployment.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3418';
const channel = process.env.PLAYWRIGHT_CHANNEL || undefined;
const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/.test(baseURL);
const fixturesURL = 'http://localhost:3419';
const FIXTURES_SPEC = /fixtures\.spec\.ts/;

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
    { name: 'desktop', testIgnore: FIXTURES_SPEC, use: { ...devices['Desktop Chrome'], channel, viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel }, testMatch: /(navigation|responsive|bag|catalog)\.spec\.ts/ },
    ...(isLocal
      ? [{ name: 'fixtures', testMatch: FIXTURES_SPEC, use: { ...devices['Desktop Chrome'], channel, baseURL: fixturesURL, viewport: { width: 1440, height: 900 } } }]
      : []),
  ],
  // Start a local production server only when testing localhost; a deployed
  // site (E2E_BASE_URL=https://…) is tested as-is.
  webServer: isLocal
    ? [
        { command: 'npx next start -p 3418', url: baseURL, reuseExistingServer: true, timeout: 120_000 },
        // Dev server (pages render per request, so the fixture catalog is used; `next dev` builds into .next/dev).
        { command: 'npx next dev -p 3419', url: fixturesURL, reuseExistingServer: true, timeout: 240_000, env: { E2E_FIXTURES: '1', NEXT_PUBLIC_GA4_ID: 'G-E2ETEST01' } },
      ]
    : undefined,
});

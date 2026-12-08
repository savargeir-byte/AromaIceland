/**
 * Visual QA of the embedded Sanity Studio (/studio), signed in with an API token.
 *
 *   STUDIO_QA_TOKEN=<token> npx tsx scripts/studio-screenshots.ts \
 *     [--base http://localhost:3418] [--out reports/screenshots/v2-after/studio] [--set default]
 *
 * The token is read from the environment only (never from a file, never logged)
 * and is placed in the browser's localStorage the same way the Studio stores a
 * login token. Without a token only the login screen can be captured.
 *
 * The script only NAVIGATES. It never clicks Publish, never edits a field and
 * never uploads files. Exception: `--set preview` opens Presentation, which
 * creates an expiring draft-mode secret document (not content).
 */
import type { Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { launchBrowser } from './lib/browser';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback;
};
const BASE = arg('base', 'http://localhost:3418');
const OUT = arg('out', 'reports/screenshots/studio');
const SET = arg('set', 'default');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? 'iwtlvc0i';
const TOKEN = process.env.STUDIO_QA_TOKEN?.trim();

type Shot = { name: string; path: string; width: number; height: number; settle?: (page: Page) => Promise<void> };
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const SETS: Record<string, Shot[]> = {
  before: [
    { name: 'studio-landing-desktop', path: '/studio', ...DESKTOP },
    { name: 'studio-structure-desktop', path: '/studio/structure', ...DESKTOP },
    { name: 'studio-products-desktop', path: '/studio/structure/products', ...DESKTOP },
    { name: 'studio-homepage-desktop', path: '/studio/structure/homePage', ...DESKTOP },
    { name: 'studio-media-desktop', path: '/studio/structure/media', ...DESKTOP },
    { name: 'studio-landing-mobile', path: '/studio', ...MOBILE },
  ],
  default: [
    { name: 'studio-dashboard-desktop', path: '/studio', ...DESKTOP },
    { name: 'studio-dashboard-mobile', path: '/studio', ...MOBILE },
    { name: 'studio-catalog-desktop', path: '/studio/vorur', ...DESKTOP },
    { name: 'studio-catalog-mobile', path: '/studio/vorur', ...MOBILE },
    { name: 'studio-media-desktop', path: '/studio/myndasafn', ...DESKTOP },
    { name: 'studio-translations-desktop', path: '/studio/thydingar', ...DESKTOP },
    { name: 'studio-seo-desktop', path: '/studio/seo', ...DESKTOP },
    { name: 'studio-help-desktop', path: '/studio/hjalp', ...DESKTOP },
    { name: 'studio-content-desktop', path: '/studio/efni', ...DESKTOP },
    { name: 'studio-homepage-editor-desktop', path: '/studio/efni/homePage', ...DESKTOP },
    { name: 'studio-content-mobile', path: '/studio/efni', ...MOBILE },
    { name: 'studio-help-mobile', path: '/studio/hjalp', ...MOBILE },
  ],
  // Opening Presentation (Forskoðun) makes Sanity create a short-lived
  // `sanity.previewUrlSecret` document for draft mode. Kept out of the default
  // set so the default QA run never writes anything to the dataset.
  preview: [{ name: 'studio-preview-desktop', path: '/studio/forskodun', ...DESKTOP }],
};

async function main() {
  const shots = SETS[SET];
  if (!shots) throw new Error(`Unknown --set ${SET}. Use one of: ${Object.keys(SETS).join(', ')}`);
  if (!TOKEN) console.warn('STUDIO_QA_TOKEN not set: only the login screen will be captured.');
  mkdirSync(OUT, { recursive: true });
  const browser = await launchBrowser();
  const results: { name: string; url: string; signedIn: boolean; overflowPx: number; errors: string[]; file: string }[] = [];
  for (const s of shots) {
    const context = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: 1 });
    if (TOKEN) {
      await context.addInitScript(
        ([key, token]) => localStorage.setItem(key, JSON.stringify({ token, time: new Date().toISOString() })),
        [`__studio_auth_token_${PROJECT_ID}`, TOKEN] as const,
      );
    }
    const page = await context.newPage();
    // Console errors only (message text, never storage or headers).
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 240));
    });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message.slice(0, 240)}`));
    await page.goto(BASE + s.path, { waitUntil: 'domcontentloaded', timeout: 120_000 });
    // The Studio boots client-side: wait for either the navbar (signed in) or the login screen.
    await page
      .waitForSelector('[data-ui="Navbar"], [data-testid="studio-navbar"], [data-testid="login-dialog"], a[href*="auth"]', { timeout: 60_000 })
      .catch(() => undefined);
    await page.waitForTimeout(4000);
    if (s.settle) await s.settle(page);
    const signedIn = (await page.locator('[data-ui="Navbar"], [data-testid="studio-navbar"]').count()) > 0;
    const overflowPx = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const file = path.join(OUT, `${s.name}.jpg`);
    await page.screenshot({ path: file, type: 'jpeg', quality: 82 });
    results.push({ name: s.name, url: s.path, signedIn, overflowPx, errors: [...new Set(errors)], file: file.replace(/\\/g, '/') });
    console.log(`${s.name.padEnd(34)} signedIn=${signedIn} overflow=${overflowPx}px consoleErrors=${new Set(errors).size}`);
    await context.close();
  }
  await browser.close();
  writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ base: BASE, set: SET, takenAt: new Date().toISOString(), results }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

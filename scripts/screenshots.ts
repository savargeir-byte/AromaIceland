/**
 * Visual QA: full-page screenshots of key templates at desktop and mobile widths.
 *
 *   npx tsx scripts/screenshots.ts [--base http://localhost:3418] [--out reports/screenshots]
 *   (run against a production build: `npm run build && npx next start -p 3418`)
 *
 * Also reports horizontal overflow per page (document wider than viewport).
 */
import type { Page } from '@playwright/test';
import { launchBrowser } from './lib/browser';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const arg = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback;
};
const BASE = arg('base', 'http://localhost:3418');
const OUT = arg('out', 'reports/screenshots');

type Shot = { name: string; path: string; width: number; height: number; action?: (page: Page) => Promise<void> };

const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };

const shots: Shot[] = [
  { name: 'is-home-desktop', path: '/is', ...DESKTOP },
  { name: 'is-home-mobile', path: '/is', ...MOBILE },
  { name: 'en-home-desktop', path: '/en', ...DESKTOP },
  { name: 'en-home-mobile', path: '/en', ...MOBILE },
  { name: 'is-about-desktop', path: '/is/um-okkur', ...DESKTOP },
  { name: 'en-delivery-desktop', path: '/en/delivery', ...DESKTOP },
  { name: 'is-delivery-mobile', path: '/is/afhending', ...MOBILE },
  { name: 'is-faq-desktop', path: '/is/algengar-spurningar', ...DESKTOP },
  { name: 'en-payment-desktop', path: '/en/payment', ...DESKTOP },
  { name: 'en-contact-mobile', path: '/en/contact', ...MOBILE },
  { name: 'is-catalog-desktop', path: '/is/vorur', ...DESKTOP },
  { name: 'is-catalog-mobile', path: '/is/vorur', ...MOBILE },
  { name: 'is-category-desktop', path: '/is/flokkar/kerti', ...DESKTOP },
  { name: 'is-product-desktop', path: '/is/vorur/keramikvasi-hekla', ...DESKTOP },
  { name: 'is-product-mobile', path: '/is/vorur/keramikvasi-hekla', ...MOBILE },
  { name: 'is-contact-desktop', path: '/is/hafa-samband', ...DESKTOP },
  { name: 'en-contact-desktop', path: '/en/contact', ...DESKTOP },
  { name: 'is-terms-desktop', path: '/is/skilmalar', ...DESKTOP },
  { name: 'is-search-desktop', path: '/is/leit?q=kerti', ...DESKTOP },
  { name: 'is-404-desktop', path: '/is/ekki-til', ...DESKTOP },
  {
    name: 'is-bag-desktop',
    path: '/is/innkaupapoki',
    ...DESKTOP,
    action: async (page) => {
      await page.evaluate(() =>
        localStorage.setItem(
          'aroma-bag',
          JSON.stringify([
            { slug: 'keramikvasi-hekla', qty: 1 },
            { slug: 'ullarteppi-heidi', qty: 2 },
            { slug: 'hordukur-lin', qty: 1 },
          ]),
        ),
      );
      await page.reload({ waitUntil: 'networkidle' });
    },
  },
  {
    name: 'is-bag-mobile',
    path: '/is/innkaupapoki',
    ...MOBILE,
    action: async (page) => {
      await page.evaluate(() => localStorage.setItem('aroma-bag', JSON.stringify([{ slug: 'ilmkerti-mosi', qty: 3 }])));
      await page.reload({ waitUntil: 'networkidle' });
    },
  },
  {
    name: 'is-mobile-navigation',
    path: '/is',
    ...MOBILE,
    action: async (page) => {
      await page.getByTestId('mobile-menu-button').click();
      await page.getByTestId('mobile-menu').waitFor({ state: 'visible' });
      await page.waitForTimeout(500);
    },
  },
  { name: 'studio', path: '/studio', ...DESKTOP },
];

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await launchBrowser();
  const results: { name: string; url: string; status: number | null; overflowPx: number; file: string }[] = [];
  for (const s of shots) {
    const context = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const res = await page.goto(BASE + s.path, { waitUntil: 'networkidle', timeout: 120_000 });
    if (s.action) await s.action(page);
    await page.evaluate(() => document.fonts.ready);
    const overflowPx = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const file = path.join(OUT, `${s.name}.jpg`);
    const isModal = s.name.includes('navigation');
    await page.screenshot({ path: file, fullPage: !isModal, type: 'jpeg', quality: 82 });
    results.push({ name: s.name, url: s.path, status: res?.status() ?? null, overflowPx, file: file.replace(/\\/g, '/') });
    console.log(`${s.name.padEnd(26)} ${String(res?.status()).padEnd(4)} overflow=${overflowPx}px`);
    await context.close();
  }
  await browser.close();
  writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ base: BASE, takenAt: new Date().toISOString(), results }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

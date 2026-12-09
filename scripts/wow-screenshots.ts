/**
 * WOW polish visual acceptance: full-page screenshots of the five key templates
 * at desktop 1440 and mobile 390, plus a first-viewport capture of each.
 *
 *   PLAYWRIGHT_CHANNEL=msedge npx tsx scripts/wow-screenshots.ts --out reports/screenshots/wow-before
 *
 * Motion runs normally (not reduced) so the captures show the real composition;
 * the page is scrolled through first so lazy images and reveals have settled.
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
const BASE = arg('base', 'http://localhost:3417');
const OUT = arg('out', 'reports/screenshots/wow-after');
const ONLY = arg('only', '');

const PAGES = [
  { name: 'home', path: '/is' },
  { name: 'content-about', path: '/is/um-okkur' },
  { name: 'delivery', path: '/is/afhending' },
  { name: 'category', path: '/is/flokkar/kynlifstaeki' },
  { name: 'product', path: '/is/vorur/swiss-navy-chocolate-bliss-lube' },
  // After-only extra: a content page with no authorized photo (drawn landscape header).
  { name: 'legal-terms', path: '/is/skilmalar' },
];
const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

async function settle(page: Page) {
  await page.evaluate(async () => {
    const step = Math.max(400, Math.round(window.innerHeight * 0.7));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 160));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(900);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const browser = await launchBrowser();
  const results: { file: string; url: string; status: number | null; overflowPx: number }[] = [];
  for (const p of PAGES) {
    if (ONLY && !ONLY.split(',').includes(p.name)) continue;
    for (const v of VIEWPORTS) {
      const context = await browser.newContext({ viewport: { width: v.width, height: v.height }, deviceScaleFactor: 1 });
      const page = await context.newPage();
      const res = await page.goto(BASE + p.path, { waitUntil: 'networkidle', timeout: 180_000 });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(1600);
      const fold = path.join(OUT, `${p.name}-${v.name}-fold.jpg`);
      await page.screenshot({ path: fold, type: 'jpeg', quality: 82 });
      await settle(page);
      const overflowPx = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      const file = path.join(OUT, `${p.name}-${v.name}.jpg`);
      await page.screenshot({ path: file, fullPage: true, type: 'jpeg', quality: 78 });
      results.push({ file: file.replace(/\\/g, '/'), url: p.path, status: res?.status() ?? null, overflowPx });
      console.log(`${p.name}-${v.name}`.padEnd(26), res?.status(), `overflow=${overflowPx}px`);
      await context.close();
    }
  }
  await browser.close();
  writeFileSync(path.join(OUT, 'index.json'), JSON.stringify({ base: BASE, takenAt: new Date().toISOString(), results }, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

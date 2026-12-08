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
 * The script only NAVIGATES (it may click a field-group tab or open a dialog).
 * It never clicks Publish, never edits a field and never uploads files.
 *
 * `--set mock` shows the homepage tools WITH content on a dataset that has none
 * yet: the browser's reads of the homePage document (and the owner tools'
 * content query) are answered with a local fixture and the Sanity image CDN
 * with generated placeholder pictures. Every write request (mutate / actions)
 * is aborted in the browser, so nothing can reach the dataset. Exception: `--set preview` opens Presentation, which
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

type Shot = { name: string; path: string; width: number; height: number; fullPage?: boolean; settle?: (page: Page) => Promise<void> };

/** Click a field-group tab in the document editor (navigation only – nothing is edited). */
const openGroup = (title: string) => async (page: Page) => {
  const tab = page.getByRole('tab', { name: title });
  if (await tab.count()) {
    await tab.first().click();
    await page.waitForTimeout(1500);
  }
};
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
/** Tall viewports for tools whose content scrolls inside the Studio (full-page screenshots cannot see it). */
const DESKTOP_TALL = { width: 1440, height: 1900 };
const MOBILE_TALL = { width: 390, height: 2600 };
const MOCK_SETS = new Set(['mock']);

/** Click a visible button/link by its accessible name (navigation only). */
const clickByName = (name: string | RegExp, role: 'button' | 'link' | 'tab' = 'button', nth = 0) => async (page: Page) => {
  const target = page.getByRole(role, { name }).nth(nth);
  if (await target.count()) {
    await target.click();
    await page.waitForTimeout(3500);
  }
};
const steps =
  (...fns: ((page: Page) => Promise<void>)[]) =>
  async (page: Page) => {
    for (const fn of fns) await fn(page);
  };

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
  // V3 Midnight Steel: dashboard, homepage images ("Forsíðuflísar"), homepage
  // editor (tiles live under "Hlutar forsíðu") and the media library.
  v3: [
    { name: 'v3-dashboard-desktop', path: '/studio', ...DESKTOP_TALL },
    { name: 'v3-dashboard-mobile', path: '/studio', ...MOBILE_TALL },
    { name: 'v3-home-images-desktop', path: '/studio/efni/forsiduflisar', ...DESKTOP },
    { name: 'v3-home-images-mobile', path: '/studio/efni/forsiduflisar', ...MOBILE },
    { name: 'v3-homepage-editor-desktop', path: '/studio/efni/homePage', ...DESKTOP },
    { name: 'v3-homepage-sections-desktop', path: '/studio/efni/homePage', ...DESKTOP, settle: openGroup('Hlutar forsíðu') },
    { name: 'v3-homepage-sections-mobile', path: '/studio/efni/homePage', ...MOBILE, settle: openGroup('Hlutar forsíðu') },
    { name: 'v3-media-desktop', path: '/studio/myndasafn', ...DESKTOP },
    { name: 'v3-media-mobile', path: '/studio/myndasafn', ...MOBILE },
    { name: 'v3-content-desktop', path: '/studio/efni', ...DESKTOP },
    { name: 'v3-catalog-desktop', path: '/studio/vorur', ...DESKTOP },
  ],
  // Homepage tools with fixture content (see header) – read-only.
  mock: [
    { name: 'mock-dashboard-desktop', path: '/studio', ...DESKTOP_TALL },
    { name: 'mock-dashboard-mobile', path: '/studio', ...MOBILE_TALL },
    { name: 'mock-home-images-desktop', path: '/studio/efni/forsiduflisar', ...DESKTOP_TALL },
    { name: 'mock-home-images-mobile', path: '/studio/efni/forsiduflisar', ...MOBILE_TALL },
    { name: 'mock-homepage-sections-desktop', path: '/studio/efni/homePage', ...DESKTOP, settle: openGroup('Hlutar forsíðu') },
    {
      name: 'mock-homepage-tiles-desktop',
      path: '/studio/efni/homePage',
      ...DESKTOP_TALL,
      settle: steps(openGroup('Hlutar forsíðu'), clickByName(/Vinsælir flokkar/)),
    },
    {
      name: 'mock-homepage-tiles-mobile',
      path: '/studio/efni/homePage',
      ...MOBILE_TALL,
      settle: steps(openGroup('Hlutar forsíðu'), clickByName(/Vinsælir flokkar/)),
    },
    // Deep links used by the pane and the dashboard (edit intent with a field path).
    // 2nd "Skipta um mynd" = first tile (the 1st belongs to the hero scene).
    { name: 'mock-replace-tile-image-desktop', path: '/studio/efni/forsiduflisar', ...DESKTOP_TALL, settle: clickByName('Skipta um mynd', 'button', 1) },
    { name: 'mock-replace-tile-image-mobile', path: '/studio/efni/forsiduflisar', ...MOBILE_TALL, settle: clickByName('Skipta um mynd', 'button', 1) },
    { name: 'mock-sort-tiles-desktop', path: '/studio/efni/forsiduflisar', ...DESKTOP_TALL, settle: clickByName('Raða með því að draga') },
    { name: 'mock-sort-tiles-mobile', path: '/studio/efni/forsiduflisar', ...MOBILE_TALL, settle: clickByName('Raða með því að draga') },
    { name: 'mock-replace-hero-image-desktop', path: '/studio', ...DESKTOP_TALL, settle: clickByName(/Skipta um forsíðumynd/) },
    { name: 'mock-tiles-link-desktop', path: '/studio', ...DESKTOP_TALL, settle: clickByName(/Breyta forsíðuflísum/) },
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
    if (MOCK_SETS.has(SET)) await installHomeMocks(page);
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
    await page.screenshot({ path: file, type: 'jpeg', quality: 82, fullPage: Boolean(s.fullPage) });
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

/* -------------------------------------------------------------------------- */
/* Read-only mocks for `--set mock`                                            */
/* -------------------------------------------------------------------------- */

/** Mock asset ids must look like real ones (hex) or the image input rejects them. */
const MOCK_IDS = {
  herosteel1m: '00000000000000000000000000000000000a0000',
  herosteel1: '00000000000000000000000000000000000a0001',
  tiletoysm: '00000000000000000000000000000000000a0002',
  tiletoys: '00000000000000000000000000000000000a0003',
  tilelubes: '00000000000000000000000000000000000a0004',
  fgflacon: '00000000000000000000000000000000000a0005',
  tiledelivery: '00000000000000000000000000000000000a0006',
  tilefaq: '00000000000000000000000000000000000a0007',
  tileabout: '00000000000000000000000000000000000a0008',
} as const;
const MOCK_LABELS = new Map<string, string>(Object.entries(MOCK_IDS).map(([name, id]) => [id, name]));

const img = (id: string, w: number, h: number, alt: string, hotspot?: { x: number; y: number }) => ({
  _type: 'accessibleImage',
  asset: { _type: 'reference', _ref: `image-${id}-${w}x${h}-webp` },
  alt: { _type: 'localeString', is: alt, en: alt },
  ...(hotspot ? { hotspot: { _type: 'sanity.imageHotspot', x: hotspot.x, y: hotspot.y, width: 0.6, height: 0.6 } } : {}),
});
const ls = (is: string, en: string) => ({ _type: 'localeString', is, en });
const tile = (key: string, title: string, size: string, extra: Record<string, unknown> = {}) => ({
  _type: 'bentoTile',
  _key: key,
  visible: true,
  eyebrow: ls('Flokkur', 'Category'),
  title: ls(title, title),
  size,
  aspect: 'auto',
  textPlacement: 'bottom-left',
  overlay: 'medium',
  lighting: 'steel',
  motion: 'zoom',
  art: 'orb',
  ...extra,
});

/** Fixture homepage (published) shaped exactly like the Studio schema. */
function mockHomePage() {
  return {
    _id: 'homePage',
    _type: 'homePage',
    _rev: 'mock-rev',
    _createdAt: '2026-12-01T10:00:00Z',
    _updatedAt: '2026-12-08T09:00:00Z',
    hero: {
      _type: 'hero',
      scenes: [
        {
          _type: 'heroScene',
          _key: 'welcome',
          eyebrow: ls('Aroma Iceland', 'Aroma Iceland'),
          headline: ls('Velkomin til Aroma Iceland', 'Welcome to Aroma Iceland'),
          description: { _type: 'localeText', is: 'Mikið vöruúrval.', en: 'A great selection.' },
          image: img(MOCK_IDS.herosteel1, 2400, 1350, 'Stálblá kyrralífsmynd', { x: 0.62, y: 0.45 }),
          mobileImage: img(MOCK_IDS.herosteel1m, 1080, 1440, 'Stálblá kyrralífsmynd'),
          lighting: 'steel',
          layers: [],
        },
        {
          _type: 'heroScene',
          _key: 'delivery',
          headline: ls('Afhending samdægurs', 'Same day delivery'),
          description: { _type: 'localeText', is: 'Látlaus afhending.', en: 'Discreet delivery.' },
          lighting: 'cobalt',
          layers: [],
        },
      ],
      motion: { _type: 'heroMotion', enabled: true, preset: 'float', speed: 'normal', sceneDuration: 9 },
    },
    sections: [
      {
        _type: 'homeSection',
        _key: 'discover',
        type: 'bento',
        visible: true,
        title: ls('Vinsælir flokkar', 'Popular Categories'),
        layout: 'bento',
        lighting: 'steel',
        tiles: [
          tile('toys', 'Kynlífstæki', 'feature', { image: img(MOCK_IDS.tiletoys, 1600, 1000, 'Abstrakt stálform', { x: 0.4, y: 0.5 }), mobileImage: img(MOCK_IDS.tiletoysm, 900, 1125, 'Abstrakt stálform') }),
          tile('lubes', 'Sleipiefni', 'tall', { image: img(MOCK_IDS.tilelubes, 1000, 1400, 'Glerflaska í bláu ljósi'), foreground: img(MOCK_IDS.fgflacon, 600, 900, 'Glerflaska') }),
          tile('all', 'Allar vörur', 'square', { eyebrow: ls('Verslun', 'Shop') }),
          tile('delivery', 'Afhent á látlausan hátt', 'wide', { eyebrow: ls('Afhending', 'Delivery'), image: img(MOCK_IDS.tiledelivery, 1800, 900, 'Dökkur pakki') }),
          tile('faq', 'Algengar spurningar', 'square', { visible: false, eyebrow: ls('Spurt og svarað', 'Questions'), image: img(MOCK_IDS.tilefaq, 1200, 1200, 'Blátt ljós') }),
          tile('about', 'Um Aroma Iceland', 'wide', { eyebrow: ls('Um okkur', 'About'), image: img(MOCK_IDS.tileabout, 1600, 1000, 'Kyrrlátt rými') }),
        ],
      },
      { _type: 'homeSection', _key: 'faq', type: 'faq', visible: true, title: ls('Algengar spurningar', 'FAQ'), limit: 6, layout: 'split' },
    ],
  };
}

/** Generated placeholder picture (steel gradient + label) for a mocked CDN image id. */
function placeholderSvg(id: string, w: number, h: number) {
  const hue = [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 40;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><radialGradient id="g" cx="65%" cy="35%" r="80%"><stop offset="0" stop-color="hsl(${205 + hue},80%,62%)"/><stop offset="0.45" stop-color="hsl(${210 + hue},45%,25%)"/><stop offset="1" stop-color="#06080D"/></radialGradient></defs>
<rect width="100%" height="100%" fill="url(#g)"/><circle cx="${w * 0.66}" cy="${h * 0.42}" r="${Math.min(w, h) * 0.18}" fill="rgba(200,220,240,0.25)" stroke="rgba(220,235,250,0.6)" stroke-width="${Math.max(2, w / 300)}"/>
<text x="${w * 0.06}" y="${h * 0.9}" font-family="Segoe UI, sans-serif" font-size="${Math.round(Math.min(w, h) / 12)}" fill="rgba(243,247,251,0.85)">${MOCK_LABELS.get(id) ?? 'mynd'}</text></svg>`;
}

async function installHomeMocks(page: Page) {
  const home = mockHomePage();
  // Safety net: no write may ever leave the browser in mock mode.
  await page.route(/api\.sanity\.io\/.*\/data\/(mutate|actions)/, (route) => route.abort());
  await page.route(/api\.sanity\.io\/.*\/assets\/images/, (route) => route.abort());
  await page.route(/api\.sanity\.io\/.*\/data\/doc\/[^/]+\/[^?]*homePage/, (route) =>
    route.fulfill({ json: { documents: [home], omitted: [{ id: 'drafts.homePage', reason: 'existence' }] } }),
  );
  // Image asset documents for the mocked references (the image input loads them by id).
  await page.route(/api\.sanity\.io\/.*\/data\/doc\/[^/]+\/image-/, (route) => {
    const ids = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop() ?? '').split(',');
    const documents = ids
      .map((id) => /^image-([a-f0-9]+)-(\d+)x(\d+)-([a-z]+)$/.exec(id))
      .filter((m): m is RegExpExecArray => m !== null)
      .map(([id, hash, w, h, ext]) => ({
        _id: id,
        _type: 'sanity.imageAsset',
        _rev: 'mock',
        assetId: hash,
        extension: ext,
        mimeType: `image/${ext}`,
        originalFilename: `${MOCK_LABELS.get(hash!) ?? 'mynd'}.${ext}`,
        url: `https://cdn.sanity.io/images/${PROJECT_ID}/production/${hash}-${w}x${h}.${ext}`,
        path: `images/${PROJECT_ID}/production/${hash}-${w}x${h}.${ext}`,
        metadata: { dimensions: { width: Number(w), height: Number(h), aspectRatio: Number(w) / Number(h) } },
      }));
    return route.fulfill({ json: { documents, omitted: [] } });
  });
  // The owner tools' content query (dashboard counts) sees the fixture too.
  await page.route(/api\.sanity\.io\/.*\/data\/query\/[^?]+\?.*tag=[^&]*owner-tools/, async (route) => {
    const url = decodeURIComponent(route.request().url());
    if (url.replace(/\+/g, ' ').includes('_type in $types')) return route.fulfill({ json: { result: [home], ms: 1, query: '' } });
    return route.continue();
  });
  await page.route(/cdn\.sanity\.io\/images\//, (route) => {
    const m = /\/([a-z0-9]+)-(\d+)x(\d+)\.[a-z]+/.exec(route.request().url());
    const [id, w, h] = m ? [m[1]!, Number(m[2]), Number(m[3])] : ['bild', 800, 600];
    return route.fulfill({ contentType: 'image/svg+xml', body: placeholderSvg(id, Math.min(w, 1600), Math.min(h, 1600)) });
  });
}

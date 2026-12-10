/**
 * Visual QA of the embedded Sanity Studio (/studio), signed in with an API token.
 *
 *   STUDIO_QA_TOKEN=<token> npx tsx scripts/studio-screenshots.ts \
 *     [--base http://localhost:3418] [--out reports/screenshots/v2-after/studio] [--set default] [--only <name part>]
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
 *
 * OFFLINE MOCK SESSION (`--set mock` or `--set bulk` WITHOUT STUDIO_QA_TOKEN):
 * the browser never talks to Sanity at all. A fake administrator is "signed
 * in" with a dummy token, and EVERY request to *.api.sanity.io is answered
 * inside the browser from neutral fixtures (GROQ evaluated locally with
 * groq-js). Writes (mutate / actions) are aborted, except writes that touch
 * ONLY fixture documents, which get a local fake answer so the bulk tools'
 * results screen can be shown (one fixture product is made to fail on
 * purpose). Uploads are always aborted. /api/studio-revalidate and
 * /api/approval are answered locally too, so the website's server routes are
 * never called. The real dataset is never read or written in this mode.
 *
 * `--set bulk` captures the Vörur bulk tools (selection, toolbar, confirmation
 * dialog, results), the Flokkar tool and the product editor tabs.
 */
import type { Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { evaluate as groqEvaluate, parse as groqParse } from 'groq-js';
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
const MOCK_SETS = new Set(['mock', 'bulk', 'mobile']);
/** M10.9 phone widths: small Android, iPhone 12-15, large phones. */
const PHONES = [
  { tag: '360', width: 360, height: 780 },
  { tag: '390', width: 390, height: 844 },
  { tag: '430', width: 430, height: 932 },
];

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
/** Choose an option in a native <select> by its element id (UI state only). */
const chooseOption = (selectId: string, value: string) => async (page: Page) => {
  await page.locator(`#${selectId}`).selectOption(value);
  await page.waitForTimeout(800);
};
/** Click a button inside the open dialog (the dialog's own confirm button). */
const clickInDialog = (name: string | RegExp) => async (page: Page) => {
  await page.getByRole('dialog').getByRole('button', { name }).first().click();
  await page.waitForTimeout(4000);
};
const SELECT_PAGE = clickByName(/^Velja allar \(\d+\)$/);
const SELECT_MATCHING = clickByName(/^Velja allar sem passa/);
/** Phones: the shortcut reads "Allar sem passa (n)". */
const SELECT_MATCHING_PHONE = clickByName(/^Allar sem passa/);
const clickTestId = (id: string) => async (page: Page) => {
  const target = page.getByTestId(id).first();
  if (await target.count()) {
    await target.click();
    await page.waitForTimeout(2500);
  }
};
/** Switch the admin language to English through the user menu (phones). */
const TO_ENGLISH = steps(clickTestId('user-menu-button'), clickByName('English', 'button'));
const PRODUCT_EDITOR = '/studio/intent/edit/id=product-prufa-handkrem;type=product/';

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
  // Vörur bulk tools, Flokkar and the product editor – offline mock session only.
  bulk: [
    { name: 'bulk-catalog-grid-desktop', path: '/studio/vorur', ...DESKTOP_TALL, settle: SELECT_PAGE },
    { name: 'bulk-catalog-grid-mobile', path: '/studio/vorur', ...MOBILE_TALL, settle: SELECT_PAGE },
    { name: 'bulk-catalog-table-desktop', path: '/studio/vorur', ...DESKTOP_TALL, settle: steps(clickByName('Sýna sem töflu'), SELECT_PAGE) },
    { name: 'bulk-catalog-filters-desktop', path: '/studio/vorur?drafts=1', ...DESKTOP },
    { name: 'bulk-confirm-publish-desktop', path: '/studio/vorur', ...DESKTOP, settle: steps(SELECT_MATCHING, clickByName(/^Birta valdar/)) },
    { name: 'bulk-confirm-publish-mobile', path: '/studio/vorur', ...MOBILE, settle: steps(SELECT_MATCHING_PHONE, clickTestId('mobile-bulk-actions'), clickByName(/^Birta valdar/)) },
    {
      name: 'bulk-confirm-category-desktop',
      path: '/studio/vorur',
      ...DESKTOP,
      settle: steps(SELECT_MATCHING, clickByName('Breyta flokki'), chooseOption('bulk-category', 'category-umhirda')),
    },
    { name: 'bulk-confirm-approve-desktop', path: '/studio/vorur', ...DESKTOP, settle: steps(SELECT_MATCHING, clickByName(/^Samþykkja valdar/)) },
    {
      name: 'bulk-results-desktop',
      path: '/studio/vorur',
      ...DESKTOP,
      settle: steps(SELECT_MATCHING, clickByName(/^Merkja uppselda/), clickInDialog(/^Merkja uppselda \d/)),
    },
    {
      name: 'bulk-results-mobile',
      path: '/studio/vorur',
      ...MOBILE,
      settle: steps(SELECT_MATCHING_PHONE, clickTestId('mobile-bulk-actions'), clickByName(/^Merkja uppselda/), clickInDialog(/^Merkja uppselda \d/)),
    },
    { name: 'bulk-categories-desktop', path: '/studio/flokkar', ...DESKTOP_TALL },
    { name: 'bulk-categories-mobile', path: '/studio/flokkar', ...MOBILE_TALL },
    { name: 'bulk-category-create-desktop', path: '/studio/flokkar', ...DESKTOP, settle: clickByName('Nýr undirflokkur í Ilmir') },
    { name: 'bulk-dashboard-desktop', path: '/studio', ...DESKTOP_TALL },
    { name: 'bulk-editor-categories-desktop', path: PRODUCT_EDITOR, ...DESKTOP_TALL, settle: openGroup('Vöruflokkar') },
    { name: 'bulk-editor-categories-mobile', path: PRODUCT_EDITOR, ...MOBILE_TALL, settle: openGroup('Vöruflokkar') },
    { name: 'bulk-editor-pricing-desktop', path: PRODUCT_EDITOR, ...DESKTOP_TALL, settle: openGroup('Verð og lagerstaða') },
    { name: 'bulk-editor-pricing-mobile', path: PRODUCT_EDITOR, ...MOBILE_TALL, settle: openGroup('Verð og lagerstaða') },
    { name: 'bulk-editor-review-desktop', path: PRODUCT_EDITOR, ...DESKTOP_TALL, settle: openGroup('Birting og yfirferð') },
  ],
  // M10.9 mobile admin: every key screen at 360 / 390 / 430 px, plus desktop regressions.
  mobile: [
    ...PHONES.flatMap((d): Shot[] => [
      { name: `m-dashboard-${d.tag}`, path: '/studio', ...d },
      { name: `m-dashboard-tall-${d.tag}`, path: '/studio', width: d.width, height: 2400 },
      { name: `m-orders-${d.tag}`, path: '/studio/pantanir', ...d },
      { name: `m-catalog-${d.tag}`, path: '/studio/vorur', ...d },
      { name: `m-catalog-selected-${d.tag}`, path: '/studio/vorur', ...d, settle: SELECT_MATCHING_PHONE },
      { name: `m-catalog-actions-${d.tag}`, path: '/studio/vorur', ...d, settle: steps(SELECT_MATCHING_PHONE, clickTestId('mobile-bulk-actions')) },
      { name: `m-catalog-filters-${d.tag}`, path: '/studio/vorur', ...d, settle: clickByName(/^Síur/) },
      { name: `m-more-${d.tag}`, path: '/studio', ...d, settle: clickTestId('bottom-nav-more') },
      { name: `m-user-menu-${d.tag}`, path: '/studio', ...d, settle: clickTestId('user-menu-button') },
      { name: `m-editor-${d.tag}`, path: PRODUCT_EDITOR, ...d },
      { name: `m-editor-pricing-${d.tag}`, path: PRODUCT_EDITOR, ...d, settle: openGroup('Verð og lagerstaða') },
      { name: `m-settings-${d.tag}`, path: '/studio/efni/siteSettings', ...d },
      { name: `m-categories-${d.tag}`, path: '/studio/flokkar', ...d },
      { name: `m-media-${d.tag}`, path: '/studio/myndasafn', ...d },
    ]),
    { name: 'm-orders-tab-390', path: '/studio/vorur', ...MOBILE, settle: clickTestId('bottom-nav-pantanir') },
    { name: 'm-dashboard-en-390', path: '/studio', ...MOBILE_TALL, settle: TO_ENGLISH },
    { name: 'm-orders-en-390', path: '/studio/pantanir', ...MOBILE, settle: TO_ENGLISH },
    { name: 'm-catalog-en-390', path: '/studio/vorur', ...MOBILE, settle: steps(TO_ENGLISH, clickByName(/^All matching/)) },
    { name: 'd-dashboard', path: '/studio', ...DESKTOP_TALL },
    { name: 'd-orders', path: '/studio/pantanir', ...DESKTOP },
    { name: 'd-catalog-table', path: '/studio/vorur', ...DESKTOP_TALL, settle: steps(clickByName('Sýna sem töflu'), SELECT_PAGE) },
    { name: 'd-catalog-selected', path: '/studio/vorur', ...DESKTOP, settle: SELECT_MATCHING },
    { name: 'd-editor', path: PRODUCT_EDITOR, ...DESKTOP },
  ],
  // Opening Presentation (Forskoðun) makes Sanity create a short-lived
  // `sanity.previewUrlSecret` document for draft mode. Kept out of the default
  // set so the default QA run never writes anything to the dataset.
  preview: [{ name: 'studio-preview-desktop', path: '/studio/forskodun', ...DESKTOP }],
};

async function main() {
  const only = arg('only', '');
  const shots = SETS[SET]?.filter((s) => !only || s.name.includes(only));
  if (!shots) throw new Error(`Unknown --set ${SET}. Use one of: ${Object.keys(SETS).join(', ')}`);
  const offline = MOCK_SETS.has(SET) && !TOKEN;
  if ((SET === 'bulk' || SET === 'mobile') && TOKEN) throw new Error(`--set ${SET} runs only as an offline mock session: unset STUDIO_QA_TOKEN.`);
  if (!TOKEN && !offline) console.warn('STUDIO_QA_TOKEN not set: only the login screen will be captured.');
  if (offline) console.log('Offline mock session: no request reaches Sanity; fixtures only.');
  mkdirSync(OUT, { recursive: true });
  const browser = await launchBrowser();
  const results: { name: string; url: string; signedIn: boolean; overflowPx: number; errors: string[]; file: string }[] = [];
  for (const s of shots) {
    // Phone widths get touch (and Chromium's mobile emulation, as on Android Chrome).
    const phone = s.width < 600;
    const mobileEmulation = phone ? { hasTouch: true, isMobile: process.env.QA_BROWSER !== 'webkit' } : {};
    const context = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: 1, ...mobileEmulation });
    const sessionToken = offline ? MOCK_SESSION_TOKEN : TOKEN;
    if (sessionToken) {
      await context.addInitScript(
        ([key, token]) => localStorage.setItem(key, JSON.stringify({ token, time: new Date().toISOString() })),
        [`__studio_auth_token_${PROJECT_ID}`, sessionToken] as const,
      );
    }
    const page = await context.newPage();
    if (offline) await installMockSession(page);
    else if (MOCK_SETS.has(SET)) await installHomeMocks(page);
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

/* -------------------------------------------------------------------------- */
/* Offline mock session (no STUDIO_QA_TOKEN): neutral catalog fixtures          */
/* -------------------------------------------------------------------------- */

/** Dummy login token: never sent anywhere, every Sanity request is answered locally. */
const MOCK_SESSION_TOKEN = 'offline-mock-session';
const MOCK_USER = {
  id: 'mock-admin',
  name: 'Prufa Stjórnandi',
  email: 'prufa@example.invalid',
  profileImage: null,
  provider: 'sanity',
  role: 'administrator',
  roles: [{ name: 'administrator', title: 'Administrator' }],
};
/** The fixture product that fails on purpose (shows a partial failure in the results). */
const MOCK_FAILING_ID = 'product-prufa-ilmolia';

type Doc = Record<string, unknown> & { _id: string; _type: string };

const mockImageId = (n: number) => {
  const id = `00000000000000000000000000000000000b${String(n).padStart(4, '0')}`;
  MOCK_LABELS.set(id, n > 100 ? 'flokkur' : 'prufuvara');
  return id;
};
const pimg = (n: number, alt = 'Vörumynd á hlutlausum bakgrunni') => ({
  _type: 'accessibleImage',
  _key: `img${n}`,
  asset: { _type: 'reference', _ref: `image-${mockImageId(n)}-800x800-webp` },
  alt: ls(alt, 'Product photo'),
});
const lt = (is: string, en: string) => ({ _type: 'localeText', is, en });
const cref = (id: string) => ({ _type: 'reference', _key: `c-${id}`, _ref: id });
const T0 = '2026-12-08T09:00:00Z';

function mockCategories(): Doc[] {
  const cat = (id: string, title: string, order: number, n: number, extra: Record<string, unknown> = {}): Doc => ({
    _id: id,
    _type: 'category',
    _rev: `rev-${id}`,
    _createdAt: T0,
    _updatedAt: T0,
    title: ls(title, title),
    slug: { _type: 'slug', current: id.replace(/^(drafts\.)?category-/, '') },
    description: lt(`${title} – prufuflokkur.`, `${title} – test category.`),
    image: pimg(n, title),
    order,
    visible: true,
    showInMenu: true,
    ...extra,
  });
  return [
    cat('category-ilmir', 'Ilmir', 10, 101),
    cat('category-ilmkerti', 'Ilmkerti', 10, 102, { parent: { _type: 'reference', _ref: 'category-ilmir' } }),
    cat('category-ilmstangir', 'Ilmstangir', 20, 103, { parent: { _type: 'reference', _ref: 'category-ilmir' }, visible: false }),
    cat('category-umhirda', 'Umhirða', 20, 104),
    cat('category-sapur', 'Sápur', 10, 105, { parent: { _type: 'reference', _ref: 'category-umhirda' }, showInMenu: false }),
    cat('category-gjafir', 'Gjafavörur', 30, 106, { archived: true }),
    cat('drafts.category-arstid', 'Árstíðabundið', 40, 107),
  ];
}

function mockProducts(): Doc[] {
  const approved = { approvalStatus: 'approved', approval: { _type: 'approvalRecord', approvedAt: T0, approvedBy: 'mock-admin', signature: 'mock' } };
  const prod = (id: string, title: string, n: number, extra: Record<string, unknown> = {}): Doc => ({
    _id: id,
    _type: 'product',
    _rev: `rev-${id}`,
    _createdAt: T0,
    _updatedAt: T0,
    title: ls(title, title),
    slug: { _type: 'slug', current: id.replace(/^(drafts\.)?product-/, '') },
    shortDescription: lt(`${title}. Prufuvara fyrir skjámyndir.`, `${title}. Test product for screenshots.`),
    images: [pimg(n, title)],
    categories: [cref('category-ilmkerti'), cref('category-ilmir')],
    primaryCategory: { _type: 'reference', _ref: 'category-ilmkerti' },
    price: 4990,
    availability: 'in_stock',
    isNew: false,
    featured: false,
    hidden: false,
    archived: false,
    approvalStatus: 'pending',
    publishedAt: T0,
    ...extra,
  });
  const later = (min: number) => new Date(Date.parse(T0) + min * 60_000).toISOString();
  return [
    prod('product-prufa-sedrus', 'Ilmkerti – sedrusviður', 1, { ...approved, featured: true }),
    prod('product-prufa-lavender', 'Ilmkerti – lavender', 2, { ...approved, onSale: true, salePrice: 3990, saleEnd: '2027-01-15T00:00:00Z', isNew: true }),
    prod('product-prufa-vanilla', 'Ilmkerti – vanilla', 3, { ...approved, onSale: true, salePrice: 4290, saleStart: '2027-01-02T00:00:00Z' }),
    prod('product-prufa-birki', 'Ilmstangir – birki', 4, { ...approved, availability: 'out_of_stock', categories: [cref('category-ilmstangir')], primaryCategory: { _type: 'reference', _ref: 'category-ilmstangir' } }),
    prod('product-prufa-handkrem', 'Handkrem – hafþyrnir', 5, { ...approved, categories: [cref('category-umhirda')], primaryCategory: { _type: 'reference', _ref: 'category-umhirda' }, price: 3490 }),
    prod('drafts.product-prufa-handkrem', 'Handkrem – hafþyrnir', 5, {
      ...approved,
      _updatedAt: later(90),
      categories: [cref('category-umhirda'), cref('category-sapur')],
      primaryCategory: { _type: 'reference', _ref: 'category-umhirda' },
      price: 3690,
      onSale: true,
      salePrice: 2990,
    }),
    prod('drafts.product-prufa-sapa', 'Sápa – íslenskur mosi', 6, { _updatedAt: later(60), categories: [cref('category-sapur')], primaryCategory: undefined, isNew: true }),
    prod('drafts.product-prufa-badsalt', 'Baðsalt – lofnarblóm', 7, { _updatedAt: later(30), images: [], price: undefined, categories: [cref('category-umhirda')] }),
    prod('drafts.product-prufa-likamsolia', 'Líkamsolía – fura', 8, { _updatedAt: later(20), images: [pimg(8, '')], categories: [] , primaryCategory: undefined }),
    prod(MOCK_FAILING_ID, 'Ilmolía – greni', 9, { approvalStatus: 'pending' }),
    prod('product-prufa-gjafakassi', 'Gjafakassi – prufa', 10, { ...approved, hidden: true, categories: [cref('category-gjafir')], primaryCategory: undefined }),
    prod('product-prufa-gamalt-kerti', 'Gamalt kerti – prufa', 11, { ...approved, archived: true, approvalStatus: 'approved' }),
    prod('product-prufa-ilmspray', 'Ilmspray – rósir', 12, { approvalStatus: 'rejected' }),
    // On the legal-exclusion list (slug from scripts/migration/aroma/catalog-review.ts): never published from bulk tools.
    prod('drafts.product-deja-vu', 'Eldri vara af gamla vefnum – bíður staðfestingar', 13, { _updatedAt: later(5), categories: [cref('category-ilmir')], primaryCategory: undefined }),
  ];
}

function mockDataset(): Doc[] {
  return [mockHomePage() as Doc, ...mockCategories(), ...mockProducts()];
}

/** Synthesised image asset documents for the mocked references. */
function mockAssetDoc(id: string): Doc | null {
  const m = /^image-([a-f0-9]+)-(\d+)x(\d+)-([a-z]+)$/.exec(id);
  if (!m) return null;
  const [, hash, w, h, ext] = m;
  return {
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
  };
}

/** Documents as a perspective sees them ("raw" = drafts and published side by side). */
function perspectiveView(docs: Doc[], perspective: string | null): Doc[] {
  if (perspective === 'raw') return docs;
  const published = docs.filter((d) => !d._id.startsWith('drafts.'));
  if (!perspective || perspective === 'published') return published;
  // drafts / previewDrafts / stacked: the draft wins, under the published id.
  const byId = new Map(published.map((d) => [d._id, d]));
  for (const d of docs) if (d._id.startsWith('drafts.')) byId.set(d._id.slice(7), { ...d, _id: d._id.slice(7), _originalId: d._id });
  return [...byId.values()];
}

async function runGroq(query: string, params: Record<string, unknown>, perspective: string | null): Promise<unknown> {
  const assets = new Map<string, Doc>();
  const docs = mockDataset();
  JSON.stringify(docs).replace(/image-[a-f0-9]+-\d+x\d+-[a-z]+/g, (id) => {
    const a = mockAssetDoc(id);
    if (a) assets.set(id, a);
    return id;
  });
  const dataset = perspectiveView([...docs, ...assets.values()], perspective);
  const tree = groqParse(query, { params });
  const value = await groqEvaluate(tree, { dataset, params });
  return value.get();
}

function queryRequest(url: URL, body: string | null): { query: string; params: Record<string, unknown>; perspective: string | null } {
  const params: Record<string, unknown> = {};
  let query = url.searchParams.get('query') ?? '';
  for (const [k, v] of url.searchParams) {
    if (!k.startsWith('$')) continue;
    try {
      params[k.slice(1)] = JSON.parse(v);
    } catch {
      params[k.slice(1)] = v;
    }
  }
  if (body) {
    try {
      const parsed = JSON.parse(body) as { query?: string; params?: Record<string, unknown> };
      if (parsed.query) query = parsed.query;
      Object.assign(params, parsed.params ?? {});
    } catch {
      /* not JSON */
    }
  }
  return { query, params, perspective: url.searchParams.get('perspective') };
}

/** Ids a mutate / actions body touches (only fixture ids may get a local fake answer). */
function touchedIds(body: string): string[] {
  const ids = new Set<string>();
  body.replace(/"(?:id|_id|draftId|publishedId)"\s*:\s*"([^"]+)"/g, (_m, id: string) => {
    ids.add(id.replace(/^drafts\./, ''));
    return '';
  });
  return [...ids];
}
const isFixtureId = (id: string) => mockDataset().some((d) => d._id.replace(/^drafts\./, '') === id);

async function installMockSession(page: Page) {
  const unhandled = new Set<string>();
  const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });

  // Every Sanity API host (project and global) is answered here – nothing leaves the browser.
  await page.route(/^https:\/\/([a-z0-9-]+\.)?(api|apicdn)\.sanity\.io\//, async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const p = url.pathname.replace(/^\/v[^/]+/, '');
    const body = req.postData();
    if (process.env.MOCK_DEBUG === '2' && /history|mutate|actions/.test(p)) console.log(`  mock ${req.method()} ${p}`);

    if (/^\/assets\//.test(p)) return route.abort();
    if (/^\/data\/(mutate|actions)\//.test(p)) {
      const ids = body ? touchedIds(body) : [];
      // Safety: anything that is not purely fixture documents is aborted.
      if (!ids.length || !ids.every(isFixtureId)) return route.abort();
      if (ids.includes(MOCK_FAILING_ID)) {
        return route.fulfill(json({ error: { type: 'mutationError', description: 'Prufuvilla: skjalið er læst (sýnir hluta-villu)' } }, 409));
      }
      return route.fulfill(json({ transactionId: `mock-${Date.now()}`, results: ids.map((id) => ({ id, operation: 'update' })) }));
    }
    if (p === '/users/me') return route.fulfill(json(MOCK_USER));
    if (/^\/users\/me\/keyvalue/.test(p)) return route.fulfill(json([]));
    if (/^\/users\//.test(p)) return route.fulfill(json([{ id: MOCK_USER.id, displayName: MOCK_USER.name, imageUrl: null }]));
    if (/\/acl$/.test(p)) {
      return route.fulfill(json([{ filter: '_id in path("**")', permissions: ['read', 'update', 'create', 'history'] }]));
    }
    if (/^\/projects\/[^/]+$/.test(p)) {
      return route.fulfill(
        json({
          id: PROJECT_ID,
          displayName: 'Aroma Iceland (prufa)',
          isBlocked: false,
          isDisabled: false,
          metadata: {},
          members: [{ id: MOCK_USER.id, role: 'administrator', roles: MOCK_USER.roles, isCurrentUser: true, isRobot: false }],
          features: [],
        }),
      );
    }
    if (/^\/projects\/[^/]+\/datasets$/.test(p)) return route.fulfill(json([{ name: 'production', aclMode: 'public' }]));
    if (/^\/projects\/[^/]+\/roles$/.test(p)) return route.fulfill(json(MOCK_USER.roles));
    if (/^\/projects\/[^/]+\/user-applications$/.test(p)) return route.fulfill(json([]));
    if (/^\/data\/history\/[^/]+\/events\/documents\//.test(p)) {
      const id = decodeURIComponent(p.split('/').pop() ?? '').replace(/^drafts\./, '');
      return route.fulfill(json({ events: { [id]: [], [`drafts.${id}`]: [] }, nextCursor: '' }));
    }
    if (/^\/data\/listen\//.test(p)) {
      return route.fulfill({ status: 200, contentType: 'text/event-stream', body: 'retry: 3600000\nevent: welcome\ndata: {"listenerName":"mock"}\n\n' });
    }
    if (/^\/data\/query\//.test(p)) {
      const { query, params, perspective } = queryRequest(url, body);
      try {
        const result = await runGroq(query, params, perspective);
        return route.fulfill(json({ result, ms: 1, query }));
      } catch (e) {
        unhandled.add(`GROQ error: ${(e as Error).message.slice(0, 120)}`);
        return route.fulfill(json({ result: null, ms: 1, query }));
      }
    }
    if (/^\/data\/doc\//.test(p)) {
      const ids = decodeURIComponent(p.split('/').pop() ?? '').split(',');
      const all = mockDataset();
      const documents: Doc[] = [];
      const omitted: { id: string; reason: string }[] = [];
      for (const id of ids) {
        const doc = all.find((d) => d._id === id) ?? mockAssetDoc(id);
        if (doc) documents.push(doc);
        else omitted.push({ id, reason: 'existence' });
      }
      return route.fulfill(json({ documents, omitted }));
    }
    if (/^\/data\/history\//.test(p)) return route.fulfill(json({ documents: [] }));
    unhandled.add(`${req.method()} ${p}`);
    return route.fulfill(json({}));
  });
  // CMS open-order summary (M10.9 badge): 3 orders need fulfilment.
  await page.route(/\/api\/orders\/summary$/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': new URL(BASE).origin, 'access-control-allow-credentials': 'true' },
      body: JSON.stringify({ counts: { new: 1, confirmed: 1, packed: 0, shipped: 1, delivered: 4, cancelled: 1, 'refunded-manual': 0 }, open: 3 }),
    }),
  );
  // Website routes the bulk tools call: answered locally (the real server routes are never hit).
  await page.route(/\/api\/studio-revalidate$/, (route) => route.fulfill(json({ revalidated: true, tags: ['product', 'category'] })));
  await page.route(/\/api\/approval$/, (route) => route.fulfill(json({ error: 'mock' }, 503)));
  await page.route(/cdn\.sanity\.io\/images\//, (route) => {
    const m = /\/([a-z0-9]+)-(\d+)x(\d+)\.[a-z]+/.exec(route.request().url());
    const [id, w, h] = m ? [m[1]!, Number(m[2]), Number(m[3])] : ['mynd', 800, 600];
    return route.fulfill({ contentType: 'image/svg+xml', body: placeholderSvg(id, Math.min(w, 1600), Math.min(h, 1600)) });
  });
  page.on('close', () => {
    if (unhandled.size && process.env.MOCK_DEBUG) console.log(`  mock: answered with {} → ${[...unhandled].join(' | ')}`);
  });
}

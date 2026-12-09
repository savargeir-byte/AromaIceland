/**
 * P18 – timed, read-only usability walkthrough of the Studio (real project).
 *
 *   STUDIO_QA_TOKEN=<token> npx tsx scripts/usability.ts [--base http://localhost:3417]
 *
 * Measures time and clicks for the owner tasks that can be performed WITHOUT
 * writing to the customer's dataset (the owner's rule: automated tests never
 * modify customer records). Scenarios that need an edit, an upload or existing
 * records are reported as "manual" or "blocked" with the reason; they are
 * never simulated.
 *
 * Opening the Presentation tool makes Sanity create short-lived preview-secret
 * documents, so the walkthrough does not open it.
 */
import type { Locator, Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { launchBrowser } from './lib/browser';

const args = process.argv.slice(2);
const BASE = args.includes('--base') ? args[args.indexOf('--base') + 1]! : 'http://localhost:3417';
const TOKEN = process.env.STUDIO_QA_TOKEN?.trim();
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? 'iwtlvc0i';

type Result = {
  id: string;
  task: string;
  status: 'pass' | 'fail' | 'manual' | 'blocked';
  seconds?: number;
  clicks?: number;
  target?: string;
  note?: string;
};

type Click = (sel: string | RegExp | Locator) => Promise<void>;

async function timed(page: Page, fn: (click: Click) => Promise<void>) {
  let clicks = 0;
  const click: Click = async (sel) => {
    const loc = typeof sel === 'object' && !(sel instanceof RegExp) ? sel : typeof sel === 'string' ? page.locator(sel).first() : page.getByRole('link', { name: sel }).or(page.getByRole('button', { name: sel })).or(page.getByRole('tab', { name: sel })).first();
    await loc.click({ timeout: 20_000 });
    clicks++;
  };
  const t0 = Date.now();
  await fn(click);
  return { seconds: Math.round((Date.now() - t0) / 100) / 10, clicks };
}

async function main() {
  if (!TOKEN) throw new Error('Set STUDIO_QA_TOKEN (never printed).');
  const browser = await launchBrowser();
  const results: Result[] = [];

  for (const viewport of [{ width: 1440, height: 900, label: 'desktop' }, { width: 390, height: 844, label: 'mobile' }]) {
    const context = await browser.newContext({ viewport });
    await context.addInitScript(
      ([key, token]) => localStorage.setItem(key, JSON.stringify({ token, time: new Date().toISOString() })),
      [`__studio_auth_token_${PROJECT_ID}`, TOKEN] as const,
    );
    const page = await context.newPage();
    const run = async (id: string, task: string, target: string, fn: (click: Click) => Promise<void>) => {
      try {
        // Every task after U01 starts from the dashboard (untimed), like an owner
        // starting a new errand, so one task's open document cannot affect the next.
        if (id !== 'U01') {
          await page.goto(`${BASE}/studio`, { waitUntil: 'domcontentloaded' });
          await page.getByText('Flýtileiðir').first().waitFor({ timeout: 60_000 });
          await page.waitForTimeout(500);
        }
        const m = await timed(page, fn);
        results.push({ id: `${id}-${viewport.label}`, task, status: 'pass', ...m, target });
      } catch (e) {
        await page.screenshot({ path: `reports/usability-fail-${id}-${viewport.label}.png` }).catch(() => undefined);
        results.push({ id: `${id}-${viewport.label}`, task, status: 'fail', target, note: e instanceof Error ? e.message.split('\n')[0] : String(e) });
        if (process.env.USABILITY_DEBUG) console.error(id, viewport.label, e instanceof Error ? e.message : e);
      }
    };

    await page.goto(`${BASE}/studio`, { waitUntil: 'domcontentloaded' });
    await run('U01', 'Open Studio and see the dashboard (Yfirlit) with quick actions', '≤ 10 s, 0 clicks', async () => {
      await page.getByText('Flýtileiðir').first().waitFor({ timeout: 60_000 });
    });
    // Finding: Sanity's own trial promotion ("You got a free upgrade!") covers the
    // mobile tool menu until dismissed once. Dismiss it like the owner would.
    const promo = page.getByRole('button', { name: 'Got it' });
    if (await promo.isVisible({ timeout: 5000 }).catch(() => false)) {
      await promo.click();
      results.push({ id: `U00-${viewport.label}`, task: 'Dismiss Sanity trial promotion popover (one-off)', status: 'pass', clicks: 1, note: 'Sanity UI, cannot be disabled in config' });
    }
    const nav = async (click: Click, name: string) => {
      const toolLink = () => page.getByRole('link', { name, exact: true }).filter({ visible: true }).first();
      if (viewport.label === 'desktop') {
        // Desktop shows the tool menu inline in the navbar.
        await click(toolLink());
        return;
      }
      // Phones: the tool menu sits in a drawer behind the navbar menu button. Let a
      // drawer that is still sliding shut after the previous task finish first.
      await page.getByRole('dialog').filter({ visible: true }).waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => undefined);
      await page.waitForTimeout(400);
      await click(page.getByRole('button', { name: 'Open menu' }).or(page.locator('[data-ui="Navbar"] button').first()).first());
      await click(toolLink());
    };
    await run('U02', 'Go to Vörur and reach the search field', '≤ 10 s', async (click) => {
      await nav(click, 'Vörur');
      await page.getByPlaceholder(/Leita/).first().waitFor({ timeout: 30_000 });
    });
    await run('U03', 'Open an existing product editor (Vörur → first product)', '≤ 15 s', async (click) => {
      await nav(click, 'Vörur');
      await page.getByPlaceholder(/Leita/).first().waitFor({ timeout: 30_000 });
      const first = page.getByRole('button', { name: 'Breyta', exact: true }).filter({ visible: true }).first();
      await click(first);
      await page.getByText(/Heiti vöru|Myndir|Verð/).filter({ visible: true }).first().waitFor({ timeout: 30_000 });
    });
    await run('U11', 'Find records missing translations (Þýðingar)', '≤ 10 s', async (click) => {
      await nav(click, 'Þýðingar');
      await page.getByRole('heading', { name: /Þýðingar/ }).filter({ visible: true }).first().waitFor({ timeout: 30_000 });
    });
    await run('U12', 'Open the homepage editor (Efni → Forsíða)', '≤ 15 s', async (click) => {
      await nav(click, 'Efni');
      await click(/^Forsíða$/);
      await page.getByText(/Aðalmynd/).filter({ visible: true }).first().waitFor({ timeout: 30_000 });
    });
    await run('U16', 'Open contact details (Efni → Tengiliðaupplýsingar)', '≤ 15 s', async (click) => {
      await nav(click, 'Efni');
      await click(/^Tengiliðaupplýsingar$/);
      await page.getByText(/Staðfest|Netfang/).filter({ visible: true }).first().waitFor({ timeout: 30_000 });
    });
    await run('U19', 'Open the media library and see the upload area (Myndasafn)', '≤ 10 s', async (click) => {
      await nav(click, 'Myndasafn');
      await page.getByText(/Dragðu|hlaða upp|Hlaða upp/i).first().waitFor({ timeout: 30_000 });
    });
    await run('U20', 'Open help (Hjálp)', '≤ 10 s', async (click) => {
      await nav(click, 'Hjálp');
      await page.getByRole('heading').filter({ visible: true }).first().waitFor({ timeout: 30_000 });
    });
    await context.close();
  }

  const notRun: Result[] = [
    ['U04', 'Change a basic description', 'manual', 'Writes a draft to a customer record: owner-run session only'],
    ['U05', 'Change an image', 'manual', 'Uploads an asset: owner-run session only'],
    ['U06', 'Save a draft', 'manual', 'Write'],
    ['U07', 'Preview changes (Forskoðun)', 'manual', 'Opening Presentation creates preview-secret documents'],
    ['U08', 'Create a neutral demonstration record', 'manual', 'Write; demonstration records must not enter production'],
    ['U09', 'Assign its category', 'manual', 'Write'],
    ['U10', 'Add Icelandic and English content', 'manual', 'Write'],
    ['U13', 'Change the homepage hero image / headline', 'manual', 'Write'],
    ['U14', 'Reorder two homepage sections', 'manual', 'Write'],
    ['U15', 'Hide a homepage section', 'manual', 'Write'],
    ['U17', 'Preview the mobile layout', 'manual', 'Presentation tool (see U07)'],
  ].map(([id, task, status, note]) => ({ id: id!, task: task!, status: status as Result['status'], note }));

  // U18 – unauthorized publication, verified against the real API.
  let u18: Result = { id: 'U18', task: 'Attempt an unauthorized approval and verify it is blocked', status: 'fail' };
  try {
    const res = await fetch(`${BASE}/api/approval`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
      body: JSON.stringify({ documentId: 'product-usability-check', action: 'approve' }),
    });
    u18 = { ...u18, status: res.status === 403 ? 'pass' : 'fail', note: `Editor (non-administrator) token → HTTP ${res.status}` };
  } catch (e) {
    u18.note = e instanceof Error ? e.message : String(e);
  }

  const all = [...results, ...notRun, u18];
  mkdirSync('reports', { recursive: true });
  writeFileSync('reports/usability-v2.json', JSON.stringify({ base: BASE, ranAt: new Date().toISOString(), results: all }, null, 2) + '\n');
  for (const r of all) console.log(`${r.id.padEnd(14)} ${r.status.padEnd(8)} ${r.seconds !== undefined ? `${r.seconds}s ${r.clicks} clicks` : ''} ${r.note ?? ''}`);
  await browser.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

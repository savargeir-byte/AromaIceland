/**
 * Real "publish in Sanity → live site updates without a redeploy" check.
 *
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/cms-live-update.ts [--base URL]
 *
 * Makes ONE genuine, owner-equivalent content edit: the homepage delivery
 * section's layout `spotlight` → `split` (shows its photograph next to the
 * text on desktop – an audit recommendation). Then it watches the live site:
 *  1. For 120 s without doing anything: if the page changes, Sanity's own
 *     webhook reached Vercel (instant updates work).
 *  2. Otherwise it sends a correctly signed webhook itself (as Sanity would)
 *     and watches again, proving the revalidation route on the deployment.
 * Refuses to run while the owner has an unpublished homepage draft.
 *
 * `--watch` writes NOTHING: the owner makes the same edit in Studio
 * (Efni → Forsíða → Hlutar forsíðu → Afhending → Útlit → "split" → Publish) and
 * the script measures when Sanity has it and when the live page shows it.
 * Tokens/secrets come from the environment and are never printed.
 */
import { createClient } from 'next-sanity';
import { encodeSignatureHeader, SIGNATURE_HEADER_NAME } from '@sanity/webhook';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const BASE = args.includes('--base') ? args[args.indexOf('--base') + 1]! : 'https://aroma-iceland.vercel.app';
const SECTION_KEY = 'delivery';
const TARGET_LAYOUT = 'split';
const SPLIT_MARKER = 'lg:grid-cols-[1.05fr_1fr]';

const token = process.env.SANITY_API_WRITE_TOKEN?.trim();
const secret = process.env.SANITY_REVALIDATE_SECRET?.trim();

async function liveIsSplit(): Promise<boolean> {
  const html = await (await fetch(`${BASE}/is`, { cache: 'no-store' })).text();
  const start = html.indexOf('data-section="home-delivery"');
  if (start < 0) throw new Error('Delivery section not found on the live page.');
  const end = html.indexOf('<section', start + 10);
  return html.slice(start, end < 0 ? undefined : end).includes(SPLIT_MARKER);
}

async function waitFor(seconds: number): Promise<number | null> {
  const t0 = Date.now();
  while (Date.now() - t0 < seconds * 1000) {
    if (await liveIsSplit()) return Math.round((Date.now() - t0) / 1000);
    await new Promise((r) => setTimeout(r, 5000));
  }
  return null;
}

async function watchOnly() {
  const anon = createClient({ projectId: 'iwtlvc0i', dataset: 'production', apiVersion: '2025-10-01', useCdn: false, perspective: 'published' });
  const layout = () => anon.fetch<string | null>('*[_id == "homePage"][0].sections[_key == $k][0].layout', { k: SECTION_KEY });
  console.log(`watching (no writes). Sanity layout now: ${(await layout()) ?? '(default)'}; live split: ${await liveIsSplit()}`);
  const t0 = Date.now();
  let publishedAt: number | null = null;
  while (Date.now() - t0 < 20 * 60 * 1000) {
    if (publishedAt === null && (await layout()) === TARGET_LAYOUT) {
      publishedAt = Date.now();
      console.log(`owner published in Sanity at ${new Date(publishedAt).toISOString()}`);
    }
    if (publishedAt !== null && (await liveIsSplit())) {
      const seconds = Math.round((Date.now() - publishedAt) / 1000);
      const summary = { ranAt: new Date().toISOString(), base: BASE, mode: 'owner edit in Studio, watched', change: `homePage.sections[${SECTION_KEY}].layout → ${TARGET_LAYOUT}`, liveUpdatedWithinSeconds: seconds, redeployed: false };
      mkdirSync('reports', { recursive: true });
      writeFileSync('reports/cms-live-update.json', JSON.stringify(summary, null, 2) + '\n');
      console.log(JSON.stringify(summary, null, 2));
      return;
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
  console.log(publishedAt === null ? 'no publish seen within 20 min' : 'published, but the live page did not change within 20 min');
  process.exitCode = 1;
}

async function main() {
  if (args.includes('--watch')) return watchOnly();
  if (!token || !secret) throw new Error('SANITY_API_WRITE_TOKEN and SANITY_REVALIDATE_SECRET must be set (never printed).');
  const client = createClient({ projectId: 'iwtlvc0i', dataset: 'production', apiVersion: '2025-10-01', token, useCdn: false, perspective: 'raw' });

  if (await client.getDocument('drafts.homePage')) throw new Error('The owner has an unpublished homepage draft; not editing.');
  const home = await client.getDocument<{ _rev: string; sections?: { _key: string; layout?: string }[] }>('homePage');
  const section = home?.sections?.find((s) => s._key === SECTION_KEY);
  if (!home || !section) throw new Error('Homepage delivery section not found.');
  const before = await liveIsSplit();
  console.log(`live before: ${before ? 'split' : 'not split'}; Sanity layout: ${section.layout ?? '(default)'}`);
  if (before || section.layout === TARGET_LAYOUT) throw new Error('Already split; nothing to verify.');

  const publishedAt = new Date();
  const res = await client
    .patch('homePage')
    .ifRevisionId(home._rev)
    .set({ [`sections[_key=="${SECTION_KEY}"].layout`]: TARGET_LAYOUT })
    .commit({ visibility: 'sync' });
  console.log(`published in Sanity at ${publishedAt.toISOString()} (rev ${res._rev})`);

  const viaSanityWebhook = await waitFor(120);
  let viaSignedCall: number | null = null;
  let signedStatus: number | null = null;
  if (viaSanityWebhook === null) {
    console.log('no change within 120 s without action → sending a signed webhook call');
    const body = JSON.stringify({ _type: 'homePage', _id: 'homePage' });
    const signature = await encodeSignatureHeader(body, Date.now(), secret);
    const hook = await fetch(`${BASE}/api/revalidate`, { method: 'POST', headers: { 'Content-Type': 'application/json', [SIGNATURE_HEADER_NAME]: signature }, body });
    signedStatus = hook.status;
    console.log(`signed webhook: HTTP ${hook.status} ${await hook.text()}`);
    viaSignedCall = await waitFor(60);
  }
  const summary = {
    ranAt: new Date().toISOString(),
    base: BASE,
    change: { document: 'homePage', section: SECTION_KEY, field: 'layout', from: section.layout ?? null, to: TARGET_LAYOUT, rev: res._rev },
    liveUpdatedBySanityWebhookWithinSeconds: viaSanityWebhook,
    signedWebhookStatus: signedStatus,
    liveUpdatedAfterSignedWebhookWithinSeconds: viaSignedCall,
    redeployed: false,
  };
  mkdirSync('reports', { recursive: true });
  writeFileSync('reports/cms-live-update.json', JSON.stringify(summary, null, 2) + '\n');
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

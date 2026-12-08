/**
 * Real CMS acceptance test against the customer's Sanity project (V3 P14).
 *
 *   SANITY_API_WRITE_TOKEN=… SANITY_REVALIDATE_SECRET=… \
 *     node --use-system-ca --import tsx scripts/sanity/cms-acceptance.ts --base http://localhost:3419
 *
 * The target server must run a production build with CONTENT_SOURCE=sanity.
 *
 * What it does (and only this):
 *  - Reads published content anonymously (as the public website does).
 *  - Creates ONE temporary draft of the homepage (tile order swapped, the first
 *    tile's animation preset, focal point and image changed), checks that the
 *    public cannot see it and that authenticated draft preview shows it, then
 *    DELETES the draft and its preview secret. Published content is never
 *    written; the published revision is compared before and after.
 *  - Sends correctly signed (and forged) webhook calls to /api/revalidate.
 *  - Checks that unapproved and excluded products are not on the website and
 *    that an Editor (non-administrator) cannot approve.
 * Tokens are read from the environment and never printed.
 */
import { createClient } from 'next-sanity';
import { stegaClean } from 'next-sanity';
import { createPreviewSecret } from '@sanity/preview-url-secret/create-secret';
import { encodeSignatureHeader, SIGNATURE_HEADER_NAME } from '@sanity/webhook';
import { mkdirSync, writeFileSync } from 'node:fs';
import { excludedProducts } from '../migration/aroma/catalog-review';

const args = process.argv.slice(2);
const BASE = args.includes('--base') ? args[args.indexOf('--base') + 1]! : 'http://localhost:3419';
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = '2025-10-01';
const WRITE_TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const WEBHOOK_SECRET = process.env.SANITY_REVALIDATE_SECRET?.trim() ?? '';
const DRAFT_ID = 'drafts.homePage';

type Check = { id: string; name: string; pass: boolean; blocked?: boolean; detail?: string };
const checks: Check[] = [];
const check = (id: string, name: string, pass: boolean, detail?: string) => {
  checks.push({ id, name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${id.padEnd(5)} ${name}${detail ? `  (${detail})` : ''}`);
};
/** Not run because a precondition outside this test is missing; never counted as a pass. */
const blocked = (id: string, name: string, detail: string) => {
  checks.push({ id, name, pass: false, blocked: true, detail });
  console.log(`BLOCK ${id.padEnd(5)} ${name}  (${detail})`);
};

type Tile = { _key: string; title?: { is?: string }; motion?: string; image?: { asset?: { _ref: string }; hotspot?: { x: number; y: number; width: number; height: number } } };
type HomeDoc = { _id: string; _rev: string; _type: string; sections?: { _key: string; type?: string; tiles?: Tile[] }[]; [k: string]: unknown };

/** Visible text only: strips tags and invisible stega markers. */
function visibleHtml(html: string): string {
  return stegaClean(html).replace(/[​-‍⁠﻿]/g, '');
}

/** Order of two tile titles inside the bento grid of a rendered page. */
function tileOrder(html: string, a: string, b: string): 'a-first' | 'b-first' | 'missing' {
  const clean = visibleHtml(html);
  const start = clean.indexOf('bento-card');
  if (start < 0) return 'missing';
  const grid = clean.slice(start);
  const ia = grid.indexOf(`>${a}<`);
  const ib = grid.indexOf(`>${b}<`);
  if (ia < 0 || ib < 0) return 'missing';
  return ia < ib ? 'a-first' : 'b-first';
}

function cookiesFrom(res: Response): string {
  return res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
}

async function main() {
  if (!WRITE_TOKEN) throw new Error('Set SANITY_API_WRITE_TOKEN (never printed).');
  const anon = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, useCdn: false, perspective: 'published' });
  const editor = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, useCdn: false, token: WRITE_TOKEN, perspective: 'raw' });

  /* 1. Published content is in Sanity and the site serves it ---------------- */
  const published = await editor.getDocument<HomeDoc>('homePage');
  check('C01', 'Homepage document exists in Sanity production', Boolean(published), published ? `rev ${published._rev}` : 'missing');
  if (!published) throw new Error('Import the content first.');
  const bento = published.sections?.find((s) => s.type === 'bento');
  const tiles = bento?.tiles ?? [];
  check('C02', 'Homepage has upper tiles with images in Sanity', tiles.length >= 2 && tiles.every((t) => t.image?.asset?._ref), `${tiles.length} tiles`);
  const [t0, t1, t2] = tiles;
  const a = t0?.title?.is ?? '';
  const b = t1?.title?.is ?? '';

  const publicHtml = await (await fetch(`${BASE}/is`)).text();
  check('C03', 'Website renders the Sanity tiles in the published order', tileOrder(publicHtml, a, b) === 'a-first', `${a} before ${b}`);
  const firstAsset = t0?.image?.asset?._ref?.replace(/^image-/, '').replace(/-(\w+)$/, '.$1') ?? '';
  check('C04', 'Website image URL comes from the Sanity CDN', publicHtml.includes('cdn.sanity.io') && (!firstAsset || publicHtml.includes(firstAsset.split('.')[0]!)));

  /* 2. Temporary draft: reorder, preset, focal point, image ---------------- */
  const existingDraft = await editor.getDocument(DRAFT_ID);
  if (existingDraft) throw new Error('A homepage draft already exists (owner work in progress); not touching it.');
  const draftTiles = tiles.map((t) => ({ ...t }));
  [draftTiles[0], draftTiles[1]] = [draftTiles[1]!, draftTiles[0]!];
  const moved = draftTiles[1]!;
  draftTiles[1] = {
    ...moved,
    motion: moved.motion === 'zoom' ? 'drift' : 'zoom',
    image: { ...moved.image, ...(t2?.image?.asset ? { asset: t2.image.asset } : {}), hotspot: { x: 0.3, y: 0.4, width: 1, height: 1 } },
  };
  const base: Partial<HomeDoc> = { ...published };
  delete base._rev;
  const draft = {
    ...base,
    _id: DRAFT_ID,
    _type: 'homePage',
    sections: published.sections?.map((s) => (s._key === bento?._key ? { ...s, tiles: draftTiles } : s)),
  };
  let secretDocCleanup = '';
  try {
    await editor.create(draft);
    check('C05', 'Temporary homepage draft created (tiles reordered, preset, focal point and image changed)', true);

    /* 3. The public cannot see drafts ---------------------------------------- */
    const anonDraft = await anon.fetch('*[_id == $id][0]', { id: DRAFT_ID }, { perspective: 'raw' }).catch(() => null);
    const anonDraftCount = await anon.fetch<number>('count(*[_id in path("drafts.**")])', {}, { perspective: 'raw' });
    check('C06', 'Anonymous API cannot read the draft', anonDraft === null && anonDraftCount === 0, `drafts visible anonymously: ${anonDraftCount}`);
    const publicAfterDraft = await (await fetch(`${BASE}/is`)).text();
    check('C07', 'Public website still shows the published order', tileOrder(publicAfterDraft, a, b) === 'a-first');

    /* 4. Authenticated draft preview ----------------------------------------- */
    const { secret } = await createPreviewSecret(editor as unknown as Parameters<typeof createPreviewSecret>[0], 'aroma-cms-acceptance', '/studio');
    secretDocCleanup = secret;
    const enable = await fetch(
      `${BASE}/api/draft-mode/enable?sanity-preview-secret=${encodeURIComponent(secret)}&sanity-preview-pathname=${encodeURIComponent('/is')}`,
      { redirect: 'manual' },
    );
    const jar = cookiesFrom(enable);
    if (enable.status === 503) {
      const why = 'the server has no valid SANITY_API_READ_TOKEN (BLOCKERS V2)';
      for (const [id, name] of [
        ['C08', 'Valid preview secret enables draft mode'],
        ['C10', 'Draft preview shows the reordered tiles'],
        ['C11', 'Draft preview shows the replaced tile image'],
        ['C12', 'Preview is never indexed or cached'],
        ['C13', 'English draft preview renders'],
        ['C14', 'Preview exit works'],
      ] as const) blocked(id, name, why);
      const forged503 = await fetch(`${BASE}/api/draft-mode/enable?sanity-preview-secret=forged&sanity-preview-pathname=/is`, { redirect: 'manual' });
      check('C09', 'Forged preview secret is refused', !cookiesFrom(forged503).includes('__prerender_bypass'), `HTTP ${forged503.status}`);
    } else {
    check('C08', 'Valid preview secret enables draft mode', [302, 307, 308].includes(enable.status) && jar.includes('__prerender_bypass'), `HTTP ${enable.status}`);
    const forged = await fetch(`${BASE}/api/draft-mode/enable?sanity-preview-secret=forged&sanity-preview-pathname=/is`, { redirect: 'manual' });
    check('C09', 'Forged preview secret is refused', !cookiesFrom(forged).includes('__prerender_bypass'), `HTTP ${forged.status}`);

    const preview = await fetch(`${BASE}/is`, { headers: { Cookie: jar } });
    const previewHtml = await preview.text();
    check('C10', 'Draft preview shows the reordered tiles', tileOrder(previewHtml, a, b) === 'b-first');
    const replacedAsset = t2?.image?.asset?._ref?.replace(/^image-/, '').split('-')[0] ?? '';
    check('C11', 'Draft preview shows the replaced tile image', Boolean(replacedAsset) && previewHtml.includes(replacedAsset));
    check('C12', 'Preview is never indexed or cached', (preview.headers.get('x-robots-tag') ?? '').includes('noindex') && (preview.headers.get('cache-control') ?? '').includes('no-store'));
    const previewEn = await fetch(`${BASE}/en`, { headers: { Cookie: jar } });
    check('C13', 'English draft preview renders', previewEn.status === 200);
    const disable = await fetch(`${BASE}/api/draft-mode/disable?redirect=/is`, { headers: { Cookie: jar }, redirect: 'manual' });
    check('C14', 'Preview exit works', [302, 307, 308].includes(disable.status), `HTTP ${disable.status}`);
    }
  } finally {
    /* 5. Discard the draft and the secret ----------------------------------- */
    await editor.delete(DRAFT_ID).catch(() => undefined);
    if (secretDocCleanup) {
      await editor.delete({ query: '*[_type == "sanity.previewUrlSecret" && secret == $s]', params: { s: secretDocCleanup } }).catch(() => undefined);
    }
  }
  const after = await editor.getDocument<HomeDoc>('homePage');
  const draftGone = !(await editor.getDocument(DRAFT_ID));
  check('C15', 'Draft discarded; published homepage unchanged', draftGone && after?._rev === published._rev, `rev ${after?._rev}`);

  /* 6. Webhook revalidation ------------------------------------------------ */
  if (WEBHOOK_SECRET) {
    const send = async (payload: object, secret: string) => {
      const body = JSON.stringify(payload);
      const signature = await encodeSignatureHeader(body, Date.now(), secret);
      return fetch(`${BASE}/api/revalidate`, { method: 'POST', headers: { 'Content-Type': 'application/json', [SIGNATURE_HEADER_NAME]: signature }, body });
    };
    const ok = await send({ _type: 'homePage', _id: 'homePage' }, WEBHOOK_SECRET);
    const okBody = (await ok.json()) as { revalidated?: boolean; tags?: string[] };
    check('C16', 'Signed webhook revalidates only the homepage tag', ok.status === 200 && okBody.revalidated === true && okBody.tags?.join() === 'homePage', JSON.stringify(okBody.tags));
    const bad = await send({ _type: 'homePage', _id: 'homePage' }, 'not-the-secret-xxxxxxxxxxxxxxxx');
    check('C17', 'Forged webhook signature is refused', bad.status === 401, `HTTP ${bad.status}`);
    const draftHook = await send({ _type: 'homePage', _id: 'drafts.homePage' }, WEBHOOK_SECRET);
    const draftBody = (await draftHook.json()) as { revalidated?: boolean };
    check('C18', 'Draft change does not trigger revalidation', draftHook.status === 200 && draftBody.revalidated === false);
  } else {
    check('C16', 'Webhook checks', false, 'SANITY_REVALIDATE_SECRET not set');
  }

  /* 7. Safeguards ---------------------------------------------------------- */
  const approve = await fetch(`${BASE}/api/approval`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${WRITE_TOKEN}` },
    body: JSON.stringify({ documentId: 'product-cms-acceptance', action: 'approve' }),
  });
  check('C19', 'Editor (non-administrator) cannot approve', approve.status === 403, `HTTP ${approve.status}`);
  const pending = await anon.fetch<{ slug: string }[]>('*[_type == "product" && !defined(approval)][0...3]{ "slug": slug.current }');
  for (const p of pending) {
    const res = await fetch(`${BASE}/is/products/${p.slug}`);
    check('C20', `Unapproved product is not on the website (${p.slug})`, res.status === 404, `HTTP ${res.status}`);
  }
  const excludedInDataset = await anon.fetch<number>('count(*[_type == "product" && slug.current in $s])', { s: excludedProducts.map((p) => p.slug) });
  check('C21', 'No excluded (tier R/U) product exists in the dataset', excludedInDataset === 0, `${excludedInDataset}`);
  const excludedPage = await fetch(`${BASE}/is/products/${excludedProducts[0]!.slug}`);
  check('C22', 'Excluded product URL is not served', excludedPage.status === 404, `HTTP ${excludedPage.status}`);

  mkdirSync('reports', { recursive: true });
  const failed = checks.filter((c) => !c.pass && !c.blocked).length;
  const blockedCount = checks.filter((c) => c.blocked).length;
  const passed = checks.filter((c) => c.pass).length;
  writeFileSync('reports/cms-acceptance.json', JSON.stringify({ base: BASE, ranAt: new Date().toISOString(), passed, failed, blocked: blockedCount, checks }, null, 2) + '\n');
  console.log(`\n${passed} passed, ${failed} failed, ${blockedCount} blocked (of ${checks.length})`);
  if (failed) process.exitCode = 1;
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

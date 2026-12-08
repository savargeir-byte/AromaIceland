/**
 * Restore the old site's "Offers" in the live Sanity dataset WITHOUT
 * overwriting anything the owner has edited.
 *
 *   # dry run (default): reads the dataset, prints the patch plan, writes nothing
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-offers.ts
 *
 *   # apply the plan (backup first)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-offers.ts --write
 *
 * What it touches (see content-import/inventory/offers.json):
 *  - category "tilbod": created when missing (never replaced).
 *  - the 7 offer products: regular price + offer price, only while the live
 *    price still equals the migrated offer price and no salePrice is set (the
 *    owner has not repriced it); the offers category is added when missing.
 *    Approval status, text and images are never changed.
 *  - homePage: adds the "offers" section when there is none.
 *  - navigation: adds the "Offers" menu item when there is none.
 *
 * Documents with an open draft are skipped and reported. Each patch is guarded
 * with `ifRevisionId`. The token is read from the environment and never printed.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient } from 'next-sanity';
import { buildSeedDocuments, categoryId, productId, type SanityDoc } from './build-seed';
import { assertPublicSafe, assertSafeSeed, datasetAcl, exportBackup } from './import';
import { resolveRefs, upload, usedRefs, type DocPlan, type Op } from './import-visuals';
import offers from '../../content-import/inventory/offers.json';

const WRITE = process.argv.includes('--write');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2025-10-01';
const TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const LOG = 'reports/sanity-offers-log.json';

type Keyed = { _key: string; [k: string]: unknown };
const keys = (v: unknown) => (Array.isArray(v) ? (v as Keyed[]).map((x) => x._key) : []);

/** Insert the seed item `key` after the nearest preceding seed item that exists live. */
function insertOp(field: string, liveItems: unknown, seedItems: Keyed[], key: string, why: string): Op | undefined {
  const have = keys(liveItems);
  if (have.includes(key)) return undefined;
  const at = seedItems.findIndex((x) => x._key === key);
  const value = seedItems[at]!;
  const prev = seedItems.slice(0, at).reverse().find((x) => have.includes(x._key));
  if (prev) return { kind: 'insert', after: `${field}[_key=="${prev._key}"]`, value: value as never, why };
  // Nothing before it exists: append at the end.
  return have.length ? { kind: 'insert', after: `${field}[-1]`, value: value as never, why } : { kind: 'set', path: field, value: [value], why };
}

export function planOffers(live: ReadonlyMap<string, SanityDoc>, seed: ReadonlyMap<string, SanityDoc>): { creates: SanityDoc[]; plans: DocPlan[] } {
  const creates: SanityDoc[] = [];
  const plans: DocPlan[] = [];
  const catId = categoryId(offers.category);
  if (!live.has(catId)) creates.push(seed.get(catId)!);

  for (const o of offers.items) {
    const id = productId(o.slug);
    const doc = live.get(id);
    if (!doc) {
      plans.push({ id, ops: [], skipped: 'not in dataset' });
      continue;
    }
    const ops: Op[] = [];
    if (doc.price === o.salePriceIsk && (doc.salePrice === undefined || doc.salePrice === null)) {
      ops.push({ kind: 'set', path: 'price', value: o.regularPriceIsk, why: 'regular price from the old site' });
      ops.push({ kind: 'set', path: 'salePrice', value: o.salePriceIsk, why: 'offer price from the old site' });
    } else if (doc.salePrice !== o.salePriceIsk || doc.price !== o.regularPriceIsk) {
      plans.push({ id, ops: [], skipped: `price edited by the owner (${String(doc.price)}/${String(doc.salePrice)}), left as is` });
      continue;
    }
    const cats = (doc.categories as { _ref: string }[] | undefined) ?? [];
    if (!cats.some((c) => c._ref === catId)) {
      const value = { _type: 'reference', _ref: catId, _key: catId };
      ops.push(cats.length ? { kind: 'insert', after: 'categories[-1]', value, why: 'offers category' } : { kind: 'set', path: 'categories', value: [value], why: 'offers category' });
    }
    plans.push({ id, ops });
  }

  const home = live.get('homePage');
  const seedHome = seed.get('homePage')!;
  const homeOp = home && insertOp('sections', home.sections, seedHome.sections as Keyed[], 'offers', 'offers section');
  plans.push(home ? { id: 'homePage', ops: homeOp ? [homeOp] : [] } : { id: 'homePage', ops: [], skipped: 'not in dataset' });

  const nav = live.get('navigation');
  const seedNav = seed.get('navigation')!;
  const navOp = nav && insertOp('main', nav.main, seedNav.main as Keyed[], 'Offers', 'offers menu item');
  plans.push(nav ? { id: 'navigation', ops: navOp ? [navOp] : [] } : { id: 'navigation', ops: [], skipped: 'not in dataset' });
  return { creates, plans };
}

const describe = (op: Op) => `${op.kind} ${op.kind === 'insert' ? `${op.value._key} after ${op.after}` : op.path} (${op.why})`;

async function main() {
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set (needed to read drafts and to write).');
  const { documents, assets, files } = buildSeedDocuments();
  assertSafeSeed(documents);
  assertPublicSafe(documents);
  const seed = new Map(documents.map((d) => [d._id, d]));

  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false, perspective: 'raw' });
  const ids = [categoryId(offers.category), ...offers.items.map((o) => productId(o.slug)), 'homePage', 'navigation'];
  const live = new Map((await client.fetch<SanityDoc[]>('*[_id in $ids]', { ids })).map((d) => [d._id, d]));
  const drafts = new Set(await client.fetch<string[]>('*[_id in $ids]._id', { ids: ids.map((id) => `drafts.${id}`) }));

  const planned = planOffers(live, seed);
  const plans = planned.plans.map((p) => (drafts.has(`drafts.${p.id}`) ? { id: p.id, ops: [], skipped: 'owner has an open draft' } : p));
  const creates = planned.creates.filter((d) => !drafts.has(`drafts.${d._id}`));

  console.log(`Target: ${PROJECT_ID}/${DATASET}  mode: ${WRITE ? 'WRITE' : 'dry run'}`);
  for (const d of creates) console.log(`${d._id}: create`);
  for (const p of plans) {
    console.log(`${p.id}: ${p.skipped ? `SKIPPED (${p.skipped})` : `${p.ops.length} change(s)`}`);
    for (const op of p.ops) console.log(`  ${describe(op)}`);
  }
  const allOps = plans.flatMap((p) => p.ops);
  const refs = usedRefs([...allOps, ...creates.map((d) => ({ kind: 'set' as const, path: '', value: d, why: '' }))]);
  console.log(`Assets to upload: ${refs.size}`);
  if (!WRITE) return console.log('Dry run only. Re-run with --write to apply.');
  if (!allOps.length && !creates.length) return console.log('Nothing to do.');

  const acl = await datasetAcl();
  if (acl !== 'public' && acl !== 'private') throw new Error(`Dataset "${DATASET}" not found or unreadable.`);
  const backup = await exportBackup();
  console.log(`Backup written: ${backup}`);
  const assetIds = await upload(client, refs, assets, files);

  // The category first, so the product references resolve.
  for (const d of creates) await client.createIfNotExists(resolveRefs(d, assetIds) as SanityDoc & { _id: string; _type: string });
  const written: string[] = [];
  for (const p of plans.filter((x) => x.ops.length)) {
    const doc = live.get(p.id)!;
    const tx = client.transaction();
    p.ops.forEach((op, i) => {
      let patch = client.patch(p.id);
      if (i === 0) patch = patch.ifRevisionId(doc._rev as string);
      if (op.kind === 'unset') patch = patch.unset([op.path]);
      else {
        const value = resolveRefs(op.value, assetIds);
        patch = op.kind === 'set' ? patch.set({ [op.path]: value }) : patch.insert('after', op.after, [value]);
      }
      tx.patch(patch);
    });
    await tx.commit({ visibility: 'sync' });
    written.push(p.id);
  }

  const summary = {
    importedAt: new Date().toISOString(),
    target: `${PROJECT_ID}/${DATASET}`,
    backup,
    created: creates.map((d) => d._id),
    documentsPatched: written,
    changes: plans.map((p) => ({ id: p.id, skipped: p.skipped, ops: p.ops.map(describe) })),
  };
  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(LOG, JSON.stringify(summary, null, 2) + '\n');
  console.log(`Created ${creates.length}, patched ${written.length} document(s); log: ${LOG}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}

/**
 * Source → Sanity → website reconciliation of the whole original catalog (112 products,
 * 13 Wix collections), and repair of category assignments.
 *
 *   # read only: writes reports/catalog-reconciliation.json, changes nothing
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/catalog-reconcile.ts
 *   # also restore missing original collection memberships in Sanity (backup first)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/catalog-reconcile.ts --write
 *
 * Source of truth for category membership: the Wix store's own `categoryIds` on every
 * captured product page (content-import/raw/products/en-*.html), mapped to Sanity through
 * content-import/inventory/wix-collections.json. The earlier imports assigned categories
 * from the five menu pages only, so collections such as Best Seller or Big Bottles had no
 * products in Sanity.
 *
 * --write only ADDS missing category references (never removes one, never touches text,
 * prices, images, publication or approval). Drafts are patched as drafts; a published
 * product is patched in place. References to a category that is not published yet are
 * weak and strengthened on publish, as the Studio does. Nothing is published, approved,
 * deleted or archived. The token is read from the environment and never printed.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient } from 'next-sanity';
import { exportBackup } from './import';
import register from '../../content-import/inventory/source-register.json';
import wix from '../../content-import/inventory/wix-collections.json';
import { approvedProducts } from '../../src/data/catalog/approved';

const WRITE = process.argv.includes('--write');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2025-10-01';
const TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const OUT = 'reports/catalog-reconciliation.json';
const RAW_DIR = path.join(process.cwd(), 'content-import/raw/products');

const norm = (s: string) =>
  decodeURIComponent(s).replace(/ð/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const slugOf = (url: string) => norm(url.split('/product-page/')[1] ?? '');
const key = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'k';
const bare = (id: string) => id.replace(/^drafts\./, '');

type SanityProduct = { _id: string; slug: string; categories: string[]; approval?: string; signed: boolean; hidden?: boolean; archived?: boolean };
type SanityCategory = { _id: string; slug: string; title?: string; visible?: boolean; archived?: boolean; showInMenu?: boolean };

/** Wix collection ids per product, from the captured English product pages. */
function sourceMemberships(): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const file of readdirSync(RAW_DIR).filter((f) => f.startsWith('en-') && f.endsWith('.html'))) {
    const html = readFileSync(path.join(RAW_DIR, file), 'utf8');
    const url = html.match(/https:\/\/www\.aromaiceland\.com\/product-page\/[^"'?#\s<]+/)?.[0];
    const ids = html.match(/"categoryIds":\[([^\]]*)\]/)?.[1];
    if (!url || ids === undefined) throw new Error(`${file}: no product URL or categoryIds`);
    out.set(slugOf(url), [...new Set(ids.match(/[0-9a-f-]{36}/g) ?? [])]);
  }
  return out;
}

/** Why a record is not on the public website (null = it is shown). */
function visibility(p: { tier: string; reason?: string }, docs: SanityProduct[], onSite: boolean) {
  if (onSite) return { shown: true, kind: 'shown', why: 'Shown on the website (reviewed repository catalog; Sanity takes over once the owner signs the approval).' };
  if (docs.length === 0) return { shown: false, kind: 'technical', why: 'TECHNICAL: missing from Sanity.' };
  if (p.tier !== 'A')
    return {
      shown: false,
      kind: 'restriction',
      why: `DOCUMENTED RESTRICTION (BLOCKERS V13, tier ${p.tier}): ${p.reason ?? ''} Kept as an unpublished, unapproved draft in Sanity; publishing it is the owner's decision.`,
    };
  return { shown: false, kind: 'technical', why: 'TECHNICAL: lawful record not shown on the website.' };
}

async function main() {
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set (needed to read drafts).');
  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false, perspective: 'raw' });
  const [products, categories] = await Promise.all([
    client.fetch<SanityProduct[]>(
      `*[_type == "product"] { _id, "slug": slug.current, "categories": coalesce(categories[]._ref, []),
        "approval": approvalStatus, "signed": defined(approval.signature), hidden, archived }`,
    ),
    client.fetch<SanityCategory[]>(`*[_type == "category"] { _id, "slug": slug.current, "title": title.is, visible, archived, showInMenu }`),
  ]);

  const members = sourceMemberships();
  const collection = new Map(wix.collections.map((c) => [c.id, c]));
  const publishedCats = new Set(categories.filter((c) => !c._id.startsWith('drafts.')).map((c) => c._id));
  const siteSlugs = new Set(approvedProducts.map((p) => p.slug));
  const bySlug = new Map<string, SanityProduct[]>();
  for (const p of products) bySlug.set(p.slug, [...(bySlug.get(p.slug) ?? []), p]);

  const unknownCollections = new Set<string>();
  const records = register.products.map((reg) => {
    const slug = slugOf(reg.url);
    const ids = members.get(slug);
    if (!ids) throw new Error(`${slug}: no captured product page`);
    const source = ids.flatMap((id) => {
      const c = collection.get(id);
      if (!c) unknownCollections.add(id);
      return c ? [c.sanity] : [];
    });
    const docs = bySlug.get(slug) ?? [];
    const repo = approvedProducts.find((p) => p.slug === slug);
    const sanityCats = [...new Set(docs.flatMap((d) => d.categories))];
    const missing = source.filter((id) => !docs.every((d) => d.categories.includes(id)));
    const repoMissing = repo ? source.filter((id) => publishedCats.has(id) && !repo.categories.includes(id.replace(/^category-/, ''))) : [];
    return {
      slug,
      name: reg.name,
      tier: reg.tier,
      oldUrl: reg.url,
      sourceCollections: ids.map((id) => collection.get(id)?.name ?? `unknown ${id}`),
      sanity: docs.map((d) => ({ id: d._id, state: d._id.startsWith('drafts.') ? 'draft' : 'published', approval: d.approval ?? 'pending', signed: d.signed, hidden: !!d.hidden, archived: !!d.archived })),
      sanityCategories: sanityCats,
      missingInSanity: missing,
      missingOnSite: repoMissing,
      visibility: visibility(reg, docs, siteSlugs.has(slug)),
      docs,
      source,
    };
  });
  if (unknownCollections.size) console.warn(`collection ids not in wix-collections.json (Wix's "All products" root etc.): ${[...unknownCollections].join(', ')}`);

  const categoryRows = wix.collections.map((c) => {
    const doc = categories.find((x) => bare(x._id) === c.sanity && !x._id.startsWith('drafts.')) ?? categories.find((x) => bare(x._id) === c.sanity);
    const inSource = records.filter((r) => r.source.includes(c.sanity)).length;
    const inSanityAfter = records.filter((r) => r.source.includes(c.sanity) || r.sanityCategories.includes(c.sanity)).length;
    return {
      collection: c.name,
      sanityId: c.sanity,
      state: !doc ? 'MISSING' : doc._id.startsWith('drafts.') ? 'draft' : 'published',
      sourceProducts: inSource,
      wixCount: c.productCount,
      sanityProductsBefore: records.filter((r) => r.sanityCategories.includes(c.sanity)).length,
      sanityProductsAfterRepair: inSanityAfter,
      onSite: records.filter((r) => r.visibility.shown && r.source.includes(c.sanity)).length,
    };
  });

  const technical = records.filter((r) => r.visibility.kind === 'technical');
  const toPatch = records.flatMap((r) => r.docs.filter((d) => r.source.some((id) => !d.categories.includes(id))).map((d) => ({ r, d })));
  const summary = {
    sourceProducts: records.length,
    sourceCollections: wix.collections.length,
    shown: records.filter((r) => r.visibility.shown).length,
    restricted: records.filter((r) => r.visibility.kind === 'restriction').length,
    technical: technical.length,
    sanityDocuments: { published: products.filter((p) => !p._id.startsWith('drafts.')).length, drafts: products.filter((p) => p._id.startsWith('drafts.')).length },
    recordsMissingFromSanity: records.filter((r) => r.docs.length === 0).map((r) => r.slug),
    documentsMissingCategories: toPatch.length,
    siteCategoryGaps: records.filter((r) => r.missingOnSite.length).map((r) => `${r.slug}: ${r.missingOnSite.join(', ')}`),
    countMismatches: categoryRows.filter((c) => c.sourceProducts !== c.wixCount).map((c) => `${c.collection}: pages ${c.sourceProducts} vs Wix count ${c.wixCount}`),
  };
  console.log(JSON.stringify(summary, null, 2));
  console.table(categoryRows);
  writeFileSync(
    OUT,
    // `docs` and `source` are working data for the repair, left out of the report.
    `${JSON.stringify({ _comment: 'Generated by scripts/sanity/catalog-reconcile.ts', generatedAt: new Date().toISOString(), summary, categories: categoryRows, records }, (k, v) => (k === 'docs' || k === 'source' ? undefined : v), 2)}\n`,
  );
  console.log(`wrote ${OUT}`);

  if (!WRITE) {
    for (const { r, d } of toPatch) console.log(`  would add to ${d._id}: ${r.source.filter((id) => !d.categories.includes(id)).join(', ')}`);
    console.log('Dry run: nothing written to Sanity. Add --write to restore the missing memberships.');
    return;
  }
  if (toPatch.length === 0) return;
  console.log(`backup: ${await exportBackup()}`);
  const tx = client.transaction();
  for (const { r, d } of toPatch) {
    const add = r.source.filter((id) => !d.categories.includes(id));
    tx.patch(d._id, (p) =>
      p.setIfMissing({ categories: [] }).append(
        'categories',
        add.map((id) =>
          publishedCats.has(id)
            ? { _type: 'reference', _key: key(id), _ref: id }
            : { _type: 'reference', _key: key(id), _ref: id, _weak: true, _strengthenOnPublish: { type: 'category' } },
        ),
      ),
    );
  }
  await tx.commit({ visibility: 'sync' });
  console.log(`restored original collection memberships on ${toPatch.length} documents`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});

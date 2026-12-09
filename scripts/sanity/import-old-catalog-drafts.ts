/**
 * Imports the remaining old-site products (tiers R/U: the records that are not
 * in the reviewed public catalog) into Sanity as UNPUBLISHED, UNAPPROVED DRAFTS,
 * so the whole original catalog is in the CMS. Requested by the owner 2026-12-09.
 *
 *   # dry run (prints the plan, writes nothing, downloads nothing)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-old-catalog-drafts.ts
 *   # apply (backup first, then images and drafts)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-old-catalog-drafts.ts --write
 *
 * Safeguards kept: every document is a draft (`drafts.product-…`, private in the
 * public dataset, never on the website) with `approvalStatus: 'pending'` and no
 * approval record. Publishing and approving in the Studio is the owner's decision;
 * the website still shows a product only after a signed approval. Existing
 * documents (draft or published) are never overwritten (`createIfNotExists`),
 * nothing is deleted. The token is read from the environment and never printed.
 *
 * Source: content-import/raw/products-inventory.json (old product pages, JSON-LD),
 * categories from content-import/inventory/old-site-categories.json.
 *
 * Known gap: categories come from the five menu pages only, not from each product's
 * Wix `categoryIds`, so collections such as Best Seller or Big Bottles were left
 * without members. Run scripts/sanity/catalog-reconcile.ts --write after this script;
 * it adds the missing original memberships (done for the 2026-12-09 import).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient } from 'next-sanity';
import { exportBackup } from './import';
import register from '../../content-import/inventory/source-register.json';
import oldCats from '../../content-import/inventory/old-site-categories.json';
import { excludedProducts } from '../migration/aroma/catalog-review';

const WRITE = process.argv.includes('--write');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2025-10-01';
const TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const LOG = 'reports/sanity-old-catalog-drafts-log.json';

const REVIEW_NOTE =
  'Flutt af gamla vefnum sem óbirt drög að beiðni eiganda (9. desember 2026). Varan birtist ekki á vefnum fyrr en hún er birt og samþykkt hér. Íslenskur texti er enn sá sami og á gamla vefnum (enska).';

/** Old category page → Sanity category id. */
const PAGE_CATEGORY: Record<string, string> = {
  '/services-8': 'category-all-poppers',
  '/services-8-1': 'category-kynlifstaeki',
  '/services-8-2': 'category-sex-boosters',
  '/services-8-3': 'category-sleipiefni',
  '/poppers-pack': 'category-tilbod',
};

const norm = (s: string) =>
  decodeURIComponent(s).replace(/ð/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const slugOf = (url: string) => norm(url.split('/product-page/')[1] ?? '');
const key = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'k';

/** One old product page from the gitignored raw crawl (read at run time, so builds never depend on it). */
type Raw = { url: string; sitemapImages: string[]; en?: { ld?: unknown }; is?: { ld?: unknown } };
const RAW_FILE = path.join(process.cwd(), 'content-import/raw/products-inventory.json');

function loadRaw(): Raw[] {
  if (!existsSync(RAW_FILE)) throw new Error(`Missing ${RAW_FILE} (gitignored raw crawl; only on the machine that ran the audit).`);
  return JSON.parse(readFileSync(RAW_FILE, 'utf8')) as Raw[];
}
type Group = 'medicine' | 'poppers' | 'spray' | 'inhaler';

function groupOf(tier: string, reason: string): Group {
  if (tier === 'R') return 'medicine';
  if (/inhal/i.test(reason) && /accessory/i.test(reason)) return 'inhaler';
  if (/spray/i.test(reason)) return 'spray';
  return 'poppers';
}

/** Categories for products the old category pages did not list, by product type. */
const GROUP_CATEGORY: Record<Group, string> = {
  medicine: 'category-sex-boosters',
  spray: 'category-sex-boosters',
  poppers: 'category-all-poppers',
  inhaler: 'category-all-poppers',
};

const AVAILABILITY: Record<string, string> = {
  'https://schema.org/InStock': 'in_stock',
  'https://schema.org/OutOfStock': 'out_of_stock',
  'https://schema.org/LimitedAvailability': 'low_stock',
  'https://schema.org/PreOrder': 'preorder',
};

/** Wix media id from a static.wixstatic.com URL, and the original-size URL. */
function wixImage(url: string) {
  const id = url.match(/\/media\/([^/]+)/)?.[1];
  return id ? { id: id.replace(/~mv2.*$/, ''), url: `https://static.wixstatic.com/media/${id}` } : undefined;
}

function plan() {
  const tierOf = new Map(register.products.map((p) => [slugOf(p.url), p]));
  const reasonOf = new Map(excludedProducts.map((e) => [norm(e.slug), e.reason]));
  const listedOn = new Map<string, string[]>();
  for (const c of oldCats.categories) for (const s of c.products) listedOn.set(norm(s), [...(listedOn.get(norm(s)) ?? []), c.path]);

  return loadRaw()
    .map((p) => ({ p, slug: slugOf(p.url), reg: tierOf.get(slugOf(p.url)) }))
    .filter(({ reg }) => reg && reg.tier !== 'A')
    .map(({ p, slug, reg }) => {
      const ld = (p.en?.ld ?? p.is?.ld) as { name?: string; description?: string; image?: { contentUrl?: string }[]; offers?: { price?: string; availability?: string } };
      const name = (ld.name ?? reg!.name).replace(/\s+/g, ' ').trim();
      const reason = reasonOf.get(slug) ?? reg!.reason ?? '';
      const group = groupOf(reg!.tier, reason);
      const pages = listedOn.get(slug) ?? [];
      const categories = [...new Set(pages.length ? pages.map((x) => PAGE_CATEGORY[x]!) : [GROUP_CATEGORY[group]])];
      const imageUrls = [...p.sitemapImages, ...(ld.image ?? []).map((i) => i.contentUrl ?? '')];
      const images = [...new Map(imageUrls.map(wixImage).filter((x) => !!x).map((x) => [x!.id, x!])).values()];
      const description = (ld.description ?? '').trim();
      return {
        slug,
        tier: reg!.tier,
        group,
        name,
        price: Number(ld.offers?.price) || undefined,
        availability: AVAILABILITY[ld.offers?.availability ?? ''] ?? 'in_stock',
        description,
        categories,
        categorySource: pages.length ? 'old-site' : 'inferred',
        images,
        oldUrl: p.url,
      };
    });
}

type Item = ReturnType<typeof plan>[number];

function document(item: Item, assets: Map<string, string>, published: Set<string>) {
  const ls = (v: string) => ({ _type: 'localeString', is: v, en: v });
  const lt = (v: string) => ({ _type: 'localeText', is: v, en: v });
  return {
    _id: `drafts.product-${item.slug}`,
    _type: 'product',
    title: ls(item.name),
    slug: { _type: 'slug', current: item.slug },
    shortDescription: lt(item.description.split('\n')[0] || item.name),
    description: lt(item.description || item.name),
    images: item.images
      .filter((img) => assets.has(img.id))
      .map((img) => ({
        _type: 'accessibleImage',
        _key: key(img.id),
        asset: { _type: 'reference', _ref: assets.get(img.id)! },
        alt: ls(`${item.name} – vörumynd`),
      })),
    // Draft-only categories cannot take a strong reference yet; Sanity strengthens it when both are published.
    categories: item.categories.map((id) =>
      published.has(id)
        ? { _type: 'reference', _key: key(id), _ref: id }
        : { _type: 'reference', _key: key(id), _ref: id, _weak: true, _strengthenOnPublish: { type: 'category' } },
    ),
    ...(item.price ? { price: item.price } : {}),
    availability: item.availability,
    featured: false,
    isNew: false,
    approvalStatus: 'pending',
    reviewNote: REVIEW_NOTE,
  };
}

async function main() {
  const items = plan();
  const counts = items.reduce<Record<string, number>>((m, i) => ({ ...m, [i.group]: (m[i.group] ?? 0) + 1 }), {});
  console.log(`${items.length} records to import as drafts: ${JSON.stringify(counts)}`);
  console.log(`images: ${items.reduce((n, i) => n + i.images.length, 0)} · without price: ${items.filter((i) => !i.price).map((i) => i.slug).join(', ') || 'none'}`);
  console.log(`categories inferred (not on an old category page): ${items.filter((i) => i.categorySource === 'inferred').length}`);
  if (items.length !== 72) throw new Error(`Expected 72 records outside the public catalog, got ${items.length}`);
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set.');

  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false, perspective: 'raw' });
  const ids = items.flatMap((i) => [`product-${i.slug}`, `drafts.product-${i.slug}`]);
  const existing = new Set(await client.fetch<string[]>(`*[_id in $ids]._id`, { ids }));
  const publishedCats = new Set(await client.fetch<string[]>(`*[_type == "category" && !(_id in path("drafts.**"))]._id`));
  const allCats = new Set(await client.fetch<string[]>(`*[_type == "category"]._id`));
  const missingCats = [...new Set(items.flatMap((i) => i.categories))].filter((id) => !allCats.has(id) && !allCats.has(`drafts.${id}`));
  if (missingCats.length) throw new Error(`Categories missing in Sanity: ${missingCats.join(', ')}`);
  const todo = items.filter((i) => !existing.has(`product-${i.slug}`) && !existing.has(`drafts.product-${i.slug}`));
  console.log(`already in Sanity (skipped): ${items.length - todo.length} · to create: ${todo.length}`);
  if (!WRITE) {
    for (const i of todo) console.log(`  ${i.slug} [${i.tier}/${i.group}] ${i.price ?? '–'} kr · ${i.images.length} img · ${i.categories.join(', ')}`);
    console.log('Dry run: nothing written. Add --write to apply.');
    return;
  }

  const backup = await exportBackup();
  console.log(`backup: ${backup}`);
  const assets = new Map<string, string>();
  const log: { slug: string; id: string; images: number; categories: string[] }[] = [];
  for (const item of todo) {
    for (const img of item.images) {
      if (assets.has(img.id)) continue;
      const res = await fetch(img.url);
      if (!res.ok) {
        console.warn(`  image ${img.id} for ${item.slug}: HTTP ${res.status}, skipped`);
        continue;
      }
      const type = res.headers.get('content-type') ?? 'image/jpeg';
      const asset = await client.assets.upload('image', Buffer.from(await res.arrayBuffer()), {
        filename: `${item.slug}-${img.id}.${type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg'}`,
        contentType: type,
        source: { name: 'aromaiceland.com', id: img.id, url: img.url },
      });
      assets.set(img.id, asset._id);
      await new Promise((r) => setTimeout(r, 300));
    }
    const doc = document(item, assets, publishedCats);
    await client.createIfNotExists(doc);
    log.push({ slug: item.slug, id: doc._id, images: doc.images.length, categories: item.categories });
    console.log(`  created ${doc._id} (${doc.images.length} img)`);
  }
  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(LOG, JSON.stringify({ at: new Date().toISOString(), backup, created: log }, null, 2) + '\n');
  console.log(`Done: ${log.length} drafts, ${assets.size} images. Log: ${LOG}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

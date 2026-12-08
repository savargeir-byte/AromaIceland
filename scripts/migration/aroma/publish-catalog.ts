/**
 * Publishes the migrated old-site catalog (inbox, review tier A) to the active local catalog.
 *
 *   npx tsx scripts/migration/aroma/publish-catalog.ts
 *
 * Reads `content-import/inbox/{products,categories}.json`, `image-map.csv` and `inventory/offers.json`, writes optimised WebP
 * copies of the product images to `public/media/catalog/` and generates `src/data/catalog/migrated.ts`.
 * Tier R/U products are never in the inbox, so they cannot be published by this script.
 *
 * `inventory/offers.json` restores the old site's verified offers: the regular price becomes `price`, the
 * discounted price `salePrice`, and the product joins the offers category.
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import type { ApprovedCategory, ApprovedImage, ApprovedProduct } from '../../../src/data/catalog/approved';

const ROOT = process.cwd();
const INBOX = path.join(ROOT, 'content-import', 'inbox');
const OUT_MEDIA = path.join(ROOT, 'public', 'media', 'catalog');
const OUT_TS = path.join(ROOT, 'src', 'data', 'catalog', 'migrated.ts');
const APPROVAL = { by: 'Site owner (published on instruction, 2026-12-07)', date: '2026-12-07' };
const MAX_EDGE = 1600;

type L<T = string> = { is: T; en: T };
interface InboxProduct {
  slug: string;
  title: L;
  shortDescription: L;
  description: L<string[]>;
  priceIsk: number;
  availability: ApprovedProduct['availability'];
  categories: string[];
  images: string[];
}
interface InboxOffers {
  source: string;
  verifiedAt: string;
  category: string;
  items: { slug: string; regularPriceIsk: number; salePriceIsk: number }[];
}
interface InboxCategory {
  slug: string;
  title: L;
  description: L;
  featured: boolean;
  order: number;
}

function parseCsv(text: string): Record<string, string>[] {
  const rows = text
    .trim()
    .split(/\r?\n/)
    .map((line) => [...line.matchAll(/"((?:[^"]|"")*)"/g)].map((m) => (m[1] ?? '').replace(/""/g, '"')));
  const [head = [], ...body] = rows;
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

async function main() {
  const products: InboxProduct[] = JSON.parse(readFileSync(path.join(INBOX, 'products.json'), 'utf8')).items;
  const categories: InboxCategory[] = JSON.parse(readFileSync(path.join(INBOX, 'categories.json'), 'utf8')).items;
  const offers: InboxOffers = JSON.parse(readFileSync(path.join(ROOT, 'content-import', 'inventory', 'offers.json'), 'utf8'));
  const offerBySlug = new Map(offers.items.map((o) => [o.slug, o]));
  if (!categories.some((c) => c.slug === offers.category)) throw new Error(`offers.json: unknown category "${offers.category}".`);
  for (const o of offers.items) {
    const p = products.find((x) => x.slug === o.slug);
    // Only approved inbox products, and only offers whose discounted price matches the migrated price.
    if (!p) throw new Error(`offers.json: "${o.slug}" is not an approved inbox product.`);
    if (p.priceIsk !== o.salePriceIsk || o.regularPriceIsk <= o.salePriceIsk) throw new Error(`offers.json: "${o.slug}" prices do not match the source.`);
  }
  const alts = new Map(parseCsv(readFileSync(path.join(INBOX, 'image-map.csv'), 'utf8')).map((r) => [r.file, r]));

  rmSync(OUT_MEDIA, { recursive: true, force: true });
  mkdirSync(OUT_MEDIA, { recursive: true });

  const outProducts: ApprovedProduct[] = [];
  for (const [index, p] of products.entries()) {
    const images: ApprovedImage[] = [];
    for (const file of p.images) {
      const name = `${path.basename(file, path.extname(file))}.webp`;
      const info = await sharp(path.join(INBOX, 'images', file))
        .rotate()
        .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82 })
        .toFile(path.join(OUT_MEDIA, name));
      const alt = alts.get(file);
      images.push({
        src: `/media/catalog/${name}`,
        alt: { is: alt?.alt_is || p.title.is, en: alt?.alt_en || p.title.en },
        width: info.width,
        height: info.height,
      });
    }
    const offer = offerBySlug.get(p.slug);
    outProducts.push({
      id: `aroma-${p.slug}`,
      slug: p.slug,
      title: p.title,
      short: p.shortDescription,
      description: p.description,
      price: offer ? offer.regularPriceIsk : p.priceIsk,
      ...(offer ? { salePrice: offer.salePriceIsk } : {}),
      availability: p.availability,
      categories: offer ? [...p.categories, offers.category] : p.categories,
      images,
      featured: index < 8,
      isNew: index < 4,
      publishedAt: APPROVAL.date,
      approval: APPROVAL,
    });
  }

  const outCategories: ApprovedCategory[] = categories.map((c) => {
    const first = outProducts.find((p) => p.categories.includes(c.slug) && p.images.length);
    return {
      id: `aroma-cat-${c.slug}`,
      slug: c.slug,
      title: c.title,
      description: c.description,
      image: first?.images[0] && { ...first.images[0], alt: c.title },
      featured: c.featured,
      order: c.order,
    };
  });

  writeFileSync(
    OUT_TS,
    `// GENERATED by scripts/migration/aroma/publish-catalog.ts – do not edit by hand.\n` +
      `// Old-site catalog, review tier A only (tiers R/U are never published).\n` +
      `import type { ApprovedCategory, ApprovedProduct } from './approved';\n\n` +
      `export const migratedCategories: ApprovedCategory[] = ${JSON.stringify(outCategories, null, 2)};\n\n` +
      `export const migratedProducts: ApprovedProduct[] = ${JSON.stringify(outProducts, null, 2)};\n`,
  );
  console.log(`Published ${outProducts.length} products, ${outCategories.length} categories, ${outProducts.reduce((n, p) => n + p.images.length, 0)} images.`);

  // Activate the pending old-URL redirects whose destination is now published.
  type Redirect = { source: string; destination: string; permanent: boolean };
  const published = new Set([...outProducts.map((p) => p.slug), ...outCategories.map((c) => c.slug)]);
  const pending: Redirect[] = JSON.parse(readFileSync(path.join(ROOT, 'content-import', 'inventory', 'redirects.pending.json'), 'utf8')).redirects;
  const activePath = path.join(ROOT, 'content-import', 'redirects.json');
  const active: Redirect[] = JSON.parse(readFileSync(activePath, 'utf8'));
  const sources = new Set(active.map((r) => r.source));
  const added = pending.filter((r) => published.has(r.destination.split('/').pop() ?? '') && !sources.has(r.source));
  writeFileSync(activePath, `${JSON.stringify([...active, ...added], null, 2)}\n`);
  console.log(`Activated ${added.length} redirects (${active.length + added.length} active).`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

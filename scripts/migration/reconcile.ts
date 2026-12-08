/**
 * P12 – Content migration reconciliation.
 *
 *   npx tsx scripts/migration/reconcile.ts [--out reports/migration-reconciliation.json]
 *
 * Recomputes the migration numbers from the files that are actually in the
 * repository instead of trusting earlier reports, and fails (exit 1) on any
 * safety problem: an excluded (tier R/U) record in the published catalog, a
 * missing image file, a duplicate slug, a redirect loop/chain, or a redirect
 * that points at a page that does not exist.
 *
 * Read-only: it never fetches anything and never writes outside --out.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { migratedCategories, migratedProducts } from '../../src/data/catalog/migrated';
import { routing } from '../../src/i18n/routing';

const ROOT = process.cwd();
const args = process.argv.slice(2);
const outIdx = args.indexOf('--out');
const OUT = outIdx >= 0 && args[outIdx + 1] ? args[outIdx + 1]! : 'reports/migration-reconciliation.json';

const readJson = <T>(p: string): T => JSON.parse(readFileSync(path.join(ROOT, p), 'utf8')) as T;

type Review = {
  counts: { total: number; A: number; R: number; U: number };
  pending: { slug: string; oldSlug: string; categories: string[] }[];
  excluded: { slug: string; tier: 'R' | 'U'; reason: string }[];
  inconsistencies: { slug: string; note: string }[];
};
type SourceRegister = { pages: unknown[]; products: { slug?: string }[] };
type ImageEntry = { file: string; usage: string; sha256: string };
type Redirect = { source: string; destination: string; permanent: boolean };
type PendingRedirects = { redirects: unknown[]; noDestination: unknown[] };

const review = readJson<Review>('content-import/inventory/catalog-review.json');
const source = readJson<SourceRegister>('content-import/inventory/source-register.json');
const images = readJson<ImageEntry[]>('content-import/inventory/image-register.json');
const redirects = readJson<Redirect[]>('content-import/redirects.json');
const pendingRedirects = readJson<PendingRedirects>('content-import/inventory/redirects.pending.json');

const errors: string[] = [];
const warnings: string[] = [];

// --- Records -------------------------------------------------------------
const excludedSlugs = new Set(review.excluded.map((e) => e.slug));
const approvedTierA = new Set(review.pending.map((p) => p.slug));
const publishedSlugs = migratedProducts.map((p) => p.slug);

const dupes = publishedSlugs.filter((s, i) => publishedSlugs.indexOf(s) !== i);
if (dupes.length) errors.push(`Duplicate product slugs: ${[...new Set(dupes)].join(', ')}`);

const leaked = publishedSlugs.filter((s) => excludedSlugs.has(s));
if (leaked.length) errors.push(`Excluded (tier R/U) records are in the published catalog: ${leaked.join(', ')}`);

const notTierA = publishedSlugs.filter((s) => !approvedTierA.has(s));
if (notTierA.length) errors.push(`Published records that are not tier A in the review register: ${notTierA.join(', ')}`);

const tierANotPublished = [...approvedTierA].filter((s) => !publishedSlugs.includes(s));
if (tierANotPublished.length) warnings.push(`Tier A records not published: ${tierANotPublished.join(', ')}`);

const tierSum = review.counts.A + review.counts.R + review.counts.U;
if (tierSum !== review.counts.total) errors.push(`Tier counts (${tierSum}) do not add up to total (${review.counts.total})`);
if (source.products.length !== review.counts.total)
  warnings.push(`Source register has ${source.products.length} products, review register says ${review.counts.total}`);
if (review.pending.length + review.excluded.length !== review.counts.total)
  errors.push(`Review register lists ${review.pending.length + review.excluded.length} records, counts say ${review.counts.total}`);

const categorySlugs = new Set(migratedCategories.map((c) => c.slug));
const unknownCategory = migratedProducts.filter((p) => p.categories.some((c) => !categorySlugs.has(c)));
if (unknownCategory.length) errors.push(`Products referencing unknown categories: ${unknownCategory.map((p) => p.slug).join(', ')}`);
const noCategory = migratedProducts.filter((p) => p.categories.length === 0);
if (noCategory.length) errors.push(`Products without a category: ${noCategory.map((p) => p.slug).join(', ')}`);

// --- Images --------------------------------------------------------------
const publicDir = path.join(ROOT, 'public');
const referenced = new Set<string>();
const missingImages: string[] = [];
const productsWithoutImages: string[] = [];
for (const p of migratedProducts) {
  if (p.images.length === 0) productsWithoutImages.push(p.slug);
  for (const img of p.images) {
    referenced.add(img.src);
    if (!existsSync(path.join(publicDir, img.src))) missingImages.push(`${p.slug}: ${img.src}`);
    if (!img.alt.is || !img.alt.en) warnings.push(`Missing alt text (${p.slug}: ${img.src})`);
  }
}
for (const c of migratedCategories) if (c.image) referenced.add(c.image.src);
if (missingImages.length) errors.push(`Image files missing on disk: ${missingImages.join('; ')}`);
if (productsWithoutImages.length) warnings.push(`Products without images: ${productsWithoutImages.join(', ')}`);

const catalogDir = path.join(publicDir, 'media', 'catalog');
const filesOnDisk = existsSync(catalogDir) ? readdirSync(catalogDir).map((f) => `/media/catalog/${f}`) : [];
const unreferencedFiles = filesOnDisk.filter((f) => !referenced.has(f));
if (unreferencedFiles.length) warnings.push(`Image files not used by any published record: ${unreferencedFiles.join(', ')}`);

const shaCount = new Map<string, string[]>();
for (const i of images) shaCount.set(i.sha256, [...(shaCount.get(i.sha256) ?? []), i.file]);
const duplicateImages = [...shaCount.values()].filter((files) => files.length > 1);

const imageUsage = images.reduce<Record<string, number>>((acc, i) => {
  const k = i.usage.split(':')[0]!;
  acc[k] = (acc[k] ?? 0) + 1;
  return acc;
}, {});

// --- Redirects -----------------------------------------------------------
const sources = new Set(redirects.map((r) => r.source));
const chains = redirects.filter((r) => sources.has(r.destination.replace(/^https?:\/\/[^/]+/, '')));
const loops = redirects.filter((r) => r.source === r.destination);
if (chains.length) errors.push(`Redirect chains: ${chains.map((r) => `${r.source} → ${r.destination}`).join('; ')}`);
if (loops.length) errors.push(`Redirect loops: ${loops.map((r) => r.source).join(', ')}`);
const dupSources = redirects.map((r) => r.source).filter((s, i, a) => a.indexOf(s) !== i);
if (dupSources.length) errors.push(`Duplicate redirect sources: ${dupSources.join(', ')}`);

// Every destination must be a real localized route.
const pathnames = routing.pathnames as Record<string, string | Record<string, string>>;
const staticPaths = new Set<string>();
for (const [key, value] of Object.entries(pathnames)) {
  for (const locale of routing.locales) {
    const localized = typeof value === 'string' ? value : value[locale];
    if (localized && !localized.includes('[')) staticPaths.add(`/${locale}${localized === '/' ? '' : localized}`);
  }
  void key;
}
const validDestination = (d: string): boolean => {
  if (staticPaths.has(d)) return true;
  const m = d.match(/^\/(is|en)\/(vorur|products|flokkar|categories)\/([^/]+)$/);
  if (!m) return false;
  const [, , kind, slug] = m;
  return kind === 'vorur' || kind === 'products' ? publishedSlugs.includes(slug!) : categorySlugs.has(slug!);
};
const badDestinations = redirects.filter((r) => !validDestination(r.destination));
if (badDestinations.length) errors.push(`Redirects to unknown pages: ${badDestinations.map((r) => `${r.source} → ${r.destination}`).join('; ')}`);
const redirectsToExcluded = redirects.filter((r) => [...excludedSlugs].some((s) => r.destination.endsWith(`/${s}`)));
if (redirectsToExcluded.length) errors.push(`Redirects pointing at excluded records: ${redirectsToExcluded.map((r) => r.source).join(', ')}`);

const result = {
  generatedAt: new Date().toISOString(),
  source: { pages: source.pages.length, products: source.products.length },
  review: { ...review.counts, inconsistenciesForOwner: review.inconsistencies.length },
  published: {
    products: migratedProducts.length,
    categories: migratedCategories.length,
    featured: migratedProducts.filter((p) => p.featured).length,
    approvals: [...new Set(migratedProducts.map((p) => `${p.approval.by} @ ${p.approval.date}`))],
  },
  images: {
    registerEntries: images.length,
    registerByUsage: imageUsage,
    catalogFilesOnDisk: filesOnDisk.length,
    referencedByPublishedRecords: referenced.size,
    missingOnDisk: missingImages.length,
    duplicateGroupsInRegister: duplicateImages,
  },
  redirects: {
    active: redirects.length,
    pendingWithDestination: pendingRedirects.redirects.length,
    noDestination: pendingRedirects.noDestination.length,
    chains: chains.length,
    loops: loops.length,
    badDestinations: badDestinations.length,
  },
  errors,
  warnings,
};

mkdirSync(path.dirname(path.join(ROOT, OUT)), { recursive: true });
writeFileSync(path.join(ROOT, OUT), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ ...result, warnings: warnings.length, errors }, null, 2));
if (errors.length) process.exit(1);

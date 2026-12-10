/**
 * Sanity export -> D1 content database (`aromaiceland-db`, CMS migrations 0001-0005).
 *
 * Pure: takes the parsed export plus facts about the asset files and returns SQL and counts. No
 * network, no file access, no secrets, so it is unit-tested on neutral synthetic documents
 * (tests/unit/d1-transform.test.ts). The CLI (scripts/d1/migrate-sanity.ts) reads the private
 * export, hashes the assets, runs this, validates the result on in-memory SQLite and applies it.
 *
 * Rules (db/SCHEMA.md in the CMS repository):
 *  - Sanity `_id` (without `drafts.`) is the primary key; `sanity_id` keeps the exact `_id`; array items
 *    use `<parentId>:<_key>`.
 *  - The 40 lawful catalog products the owner approved in the reviewed git catalog (2026-12-07) are the
 *    products the site shows today (all 40 Sanity copies are still `pending`, so no signature exists).
 *    They are migrated with approval_scheme `repository`, source `repository`, from the repository
 *    record. Nothing is signed or re-signed here; sanity-v1 approvals (none exist in this dataset) would
 *    be copied byte for byte.
 *  - The 72 legally restricted products (legal-exclusions.ts, tiers R/U) stay drafts with
 *    `legal_restriction` set; their images are `private` media (never uploaded, never public).
 *  - The migration is replaceable: the SQL starts by deleting the rows it owns (children first).
 */
import { createHash } from 'node:crypto';
import { contentHash } from '../../../src/lib/approval/approval';
import { legalExclusionTier, LEGAL_TIER_REASONS } from '../../../src/sanity/lib/legal-exclusions';

/* ----------------------------------------------------------------------------- input types */

export interface SanityDoc {
  _id: string;
  _type: string;
  _rev?: string;
  _createdAt?: string;
  _updatedAt?: string;
  [key: string]: unknown;
}

/** Facts about one Sanity asset file (computed by the CLI from the exported bytes). */
export interface AssetInfo {
  id: string;
  kind: 'image' | 'video' | 'file';
  mime: string;
  ext: string;
  bytes: number;
  sha256: string;
  sha1: string;
  width?: number;
  height?: number;
  lqip?: string;
  originalFilename?: string;
  altIs?: string;
  altEn?: string;
}

/** A file shipped with the website under public/media (immutable static asset). */
export interface StaticFileInfo {
  /** Public path, e.g. /media/catalog/x.webp. */
  path: string;
  sha256: string;
  sha1: string;
  bytes: number;
  mime: string;
}

export interface RepoImage {
  src: string;
  alt: { is: string; en: string };
  width: number;
  height: number;
}
export interface RepoProduct {
  id: string;
  slug: string;
  title: { is: string; en: string };
  short: { is: string; en: string };
  description: { is: string[]; en: string[] };
  price: number;
  salePrice?: number;
  availability: string;
  categories: string[];
  images: RepoImage[];
  featured: boolean;
  isNew: boolean;
  publishedAt: string;
  approval: { by: string; date: string };
}
export interface RepoCategory {
  id: string;
  slug: string;
  title: { is: string; en: string };
  description: { is: string; en: string };
  image?: RepoImage;
  featured: boolean;
  order: number;
}

export interface RedirectInput {
  source: string;
  destination: string;
  permanent: boolean;
}

export interface TransformInput {
  /** Every document of the export with its verbatim NDJSON line (for sanity_documents). */
  docs: { doc: SanityDoc; raw: string }[];
  assets: Map<string, AssetInfo>;
  staticFiles: StaticFileInfo[];
  repoProducts: RepoProduct[];
  repoCategories: RepoCategory[];
  redirects: RedirectInput[];
  exportedAt: string;
  /** Widths of the pre-built WebP variants uploaded to KV next to an original (IMAGE_WIDTHS). */
  imageWidths: readonly number[];
}

/* ---------------------------------------------------------------------------- output types */

export interface MediaPlan {
  id: string;
  storage: 'static' | 'kv' | 'private';
  /** Sanity asset id whose bytes go to KV (storage kv only). */
  assetId?: string;
  kvKey?: string;
  /** Widths of the variants that must exist in KV (storage kv, images only). */
  variantWidths: number[];
  mime: string;
  sha256: string;
}

export interface TransformResult {
  sql: string;
  /** The same SQL as single statements (for the D1 REST batch API). */
  statements: string[];
  /** Row counts per D1 table after the import (what the target database must contain). */
  expected: Record<string, number>;
  /** Sanity document counts per type (published / drafts) for the parity table. */
  sanity: Record<string, { published: number; drafts: number }>;
  media: MediaPlan[];
  restrictedProducts: number;
  /** Sanity assets whose bytes already ship as a static file (recorded as media aliases). */
  mediaAliases: number;
  warnings: string[];
  /** Largest single SQL statement in bytes (D1 limit 100 KB). */
  maxStatementBytes: number;
}

/* --------------------------------------------------------------------------------- helpers */

type Row = Record<string, unknown>;
type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const arr = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObj) : []);
const text = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const bool01 = (v: unknown, dflt: 0 | 1): 0 | 1 => (typeof v === 'boolean' ? (v ? 1 : 0) : dflt);
const L = (v: unknown): { is: string | null; en: string | null } => (isObj(v) ? { is: text(v.is), en: text(v.en) } : { is: null, en: null });
const locJson = (v: unknown): { is?: string; en?: string } | undefined => {
  const { is, en } = L(v);
  return is || en ? { ...(is ? { is } : {}), ...(en ? { en } : {}) } : undefined;
};

function iso(v: unknown): string | null {
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

export function sqlLiteral(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') {
    if (!Number.isFinite(v)) throw new Error('non-finite number in SQL');
    return String(v);
  }
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (typeof v === 'string') return `'${v.replace(/'/g, "''")}'`;
  return `'${JSON.stringify(v).replace(/'/g, "''")}'`;
}

const sha256Hex = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');
const publishedId = (id: string) => id.replace(/^drafts\./, '').replace(/^versions\.[^.]+\./, '');

/** Image slot object as stored by Sanity (`accessibleImage`). */
interface SanityImage {
  ref: string;
  alt: { is: string | null; en: string | null };
  hotspot?: { x: number; y: number; width?: number; height?: number };
  crop?: { top: number; bottom: number; left: number; right: number };
}

function readImage(v: unknown): SanityImage | null {
  if (!isObj(v) || !isObj(v.asset) || typeof v.asset._ref !== 'string') return null;
  const img: SanityImage = { ref: v.asset._ref, alt: L(v.alt) };
  if (isObj(v.hotspot) && num(v.hotspot.x) !== null && num(v.hotspot.y) !== null) {
    img.hotspot = { x: v.hotspot.x as number, y: v.hotspot.y as number };
    if (num(v.hotspot.width) !== null) img.hotspot.width = v.hotspot.width as number;
    if (num(v.hotspot.height) !== null) img.hotspot.height = v.hotspot.height as number;
  }
  if (isObj(v.crop)) {
    const { top, bottom, left, right } = v.crop;
    if ([top, bottom, left, right].every((n) => num(n) !== null)) {
      img.crop = { top: top as number, bottom: bottom as number, left: left as number, right: right as number };
    }
  }
  return img;
}

interface TableWriter {
  insert(table: string, row: Row): void;
}

/* ------------------------------------------------------------------------------- transform */

export function transformSanityExport(input: TransformInput): TransformResult {
  const warnings: string[] = [];
  const warn = (m: string) => warnings.push(m);
  const docs = input.docs.map((d) => d.doc);
  const byId = new Map(docs.map((d) => [d._id, d]));
  const ofType = (t: string, drafts: boolean) => docs.filter((d) => d._type === t && d._id.startsWith('drafts.') === drafts);

  // ----- statements, in dependency order
  const sections: Record<string, string[]> = {};
  const expected: Record<string, number> = {};
  const writer: TableWriter = {
    insert(table, row) {
      const cols = Object.keys(row);
      (sections[table] ??= []).push(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map((c) => sqlLiteral(row[c])).join(', ')});`);
      expected[table] = (expected[table] ?? 0) + 1;
    },
  };

  // ----- media planning ------------------------------------------------------------------
  const mediaRows = new Map<string, Row>();
  const mediaPlan = new Map<string, MediaPlan>();
  const mediaRefs = new Map<string, Row>();
  const aliases: Row[] = [];
  const staticByPath = new Map(input.staticFiles.map((f) => [f.path, f]));

  /** Sanity assets used by something public (published, non-restricted) go to KV; the rest is private. */
  const publicAssets = new Set<string>();
  const restrictedAssets = new Set<string>();
  const collectAssetRefs = (v: unknown, into: Set<string>) => {
    if (Array.isArray(v)) v.forEach((x) => collectAssetRefs(x, into));
    else if (isObj(v)) {
      for (const [k, x] of Object.entries(v)) {
        if (k === '_ref' && typeof x === 'string' && /^(image|file)-/.test(x)) into.add(x);
        else collectAssetRefs(x, into);
      }
    }
  };
  const repoSlugs = new Set(input.repoProducts.map((p) => p.slug));
  const productSlug = (d: SanityDoc) => (isObj(d.slug) ? text(d.slug.current) : null);
  const tierOf = (d: SanityDoc) => legalExclusionTier({ id: d._id, slug: productSlug(d) ?? undefined });
  for (const d of docs) {
    if (d._type.startsWith('sanity.') || d._type.startsWith('system.')) continue;
    if (d._type === 'product') {
      const restricted = tierOf(d) !== undefined || d._id.startsWith('drafts.');
      // Published product documents are NOT the source of the catalog (the repository record is, see
      // the header); their images are static twins and recorded as aliases. Only drafts need media rows.
      if (restricted || !repoSlugs.has(productSlug(d) ?? '')) collectAssetRefs(d, restricted ? restrictedAssets : publicAssets);
      continue;
    }
    if (d._id.startsWith('drafts.')) collectAssetRefs(d, restrictedAssets);
    else collectAssetRefs(d, publicAssets);
  }

  function ensureSanityMedia(assetId: string): string {
    const existing = mediaRows.get(assetId);
    if (existing) return assetId;
    const a = input.assets.get(assetId);
    if (!a) throw new Error(`asset ${assetId} is referenced but missing from the export`);
    const isPublic = publicAssets.has(assetId);
    const base: Row = {
      id: assetId,
      source: 'sanity',
      kind: a.kind,
      mime: a.mime,
      width: a.width ?? null,
      height: a.height ?? null,
      bytes: a.bytes,
      sha256: a.sha256,
      original_filename: a.originalFilename ?? null,
      alt_is: a.altIs ?? null,
      alt_en: a.altEn ?? null,
      lqip: a.lqip ?? null,
      uploaded_by: 'import',
      sanity_id: assetId,
      sanity_sha1: a.sha1,
    };
    if (isPublic) {
      const kvKey = `m/${a.sha256}/orig.${a.ext}`;
      const widths = a.kind === 'image' && a.mime === 'image/webp' && a.width ? input.imageWidths.filter((w) => w < (a.width as number)) : [];
      mediaRows.set(assetId, { ...base, storage: 'kv', key: `/media/u/${kvKey}`, kv_key: kvKey, variants: widths.length ? widths : null });
      mediaPlan.set(assetId, { id: assetId, storage: 'kv', assetId, kvKey, variantWidths: widths, mime: a.mime, sha256: a.sha256 });
    } else {
      mediaRows.set(assetId, { ...base, storage: 'private', key: `assets/${assetId}.${a.ext}`, kv_key: null, variants: null });
      mediaPlan.set(assetId, { id: assetId, storage: 'private', variantWidths: [], mime: a.mime, sha256: a.sha256 });
    }
    return assetId;
  }

  function ensureStaticMedia(img: RepoImage): string {
    const f = staticByPath.get(img.src);
    if (!f) throw new Error(`repository image ${img.src} is not a file under public/media`);
    const id = `static:${img.src.replace(/^\/+/, '')}`;
    if (!mediaRows.has(id)) {
      mediaRows.set(id, {
        id,
        storage: 'static',
        key: img.src,
        source: 'static',
        kind: 'image',
        mime: f.mime,
        width: img.width,
        height: img.height,
        bytes: f.bytes,
        sha256: f.sha256,
        original_filename: img.src.split('/').pop() ?? null,
        alt_is: img.alt.is,
        alt_en: img.alt.en,
        uploaded_by: 'import',
        kv_key: null,
        variants: null,
      });
      mediaPlan.set(id, { id, storage: 'static', variantWidths: [], mime: f.mime, sha256: f.sha256 });
      // The Sanity asset with the same bytes (the twin uploaded by the old import) points here.
      const twin = [...input.assets.values()].find((a) => a.sha1 === f.sha1);
      if (twin) aliases.push({ alias: twin.id, entity_type: 'media', entity_id: id, source: 'sanity' });
    }
    return id;
  }

  const ref = (mediaId: string, entityType: string, entityId: string, path: string) => {
    mediaRefs.set(`${mediaId}|${entityType}|${entityId}|${path}`, { media_id: mediaId, entity_type: entityType, entity_id: entityId, path });
  };

  /** Slot columns `<prefix>_media_id`, `_alt_is`, `_alt_en`, `_hotspot`, `_crop` for one image. */
  function slot(prefix: string, v: unknown, entityType: string, entityId: string, path: string): Row {
    const img = readImage(v);
    const cols = (m: string | null, ai: string | null, ae: string | null, h: unknown, c: unknown): Row => ({
      [`${prefix}_media_id`]: m,
      [`${prefix}_alt_is`]: ai,
      [`${prefix}_alt_en`]: ae,
      [`${prefix}_hotspot`]: h ?? null,
      [`${prefix}_crop`]: c ?? null,
    });
    if (!img) return cols(null, null, null, null, null);
    const id = ensureSanityMedia(img.ref);
    ref(id, entityType, entityId, path);
    return cols(id, img.alt.is, img.alt.en, img.hotspot ? JSON.stringify(img.hotspot) : null, img.crop ? JSON.stringify(img.crop) : null);
  }

  /** ImageRef inside a JSON column. */
  function imageRef(v: unknown, entityType: string, entityId: string, path: string): Json | undefined {
    const img = readImage(v);
    if (!img) return undefined;
    const id = ensureSanityMedia(img.ref);
    ref(id, entityType, entityId, path);
    const alt = locJson(img.alt);
    return { mediaId: id, ...(alt ? { alt } : {}), ...(img.hotspot ? { hotspot: img.hotspot } : {}), ...(img.crop ? { crop: img.crop } : {}) };
  }

  const fileMediaId = (v: unknown, entityType: string, entityId: string, path: string): string | undefined => {
    if (!isObj(v) || !isObj(v.asset) || typeof v.asset._ref !== 'string') return undefined;
    const id = ensureSanityMedia(v.asset._ref);
    ref(id, entityType, entityId, path);
    return id;
  };

  // ----- links ----------------------------------------------------------------------------
  const productIds = new Set<string>();
  const categoryIds = new Set<string>();
  for (const d of docs) {
    if (d._type === 'product') productIds.add(publishedId(d._id));
    if (d._type === 'category') categoryIds.add(publishedId(d._id));
  }

  function linkCols(prefix: string, link: unknown): Row {
    const empty: Row = { [`${prefix}kind`]: null, [`${prefix}route`]: null, [`${prefix}product_id`]: null, [`${prefix}category_id`]: null };
    if (!isObj(link)) return empty;
    const kind = link.kind;
    if (kind === 'route' && text(link.route)) return { ...empty, [`${prefix}kind`]: 'route', [`${prefix}route`]: link.route };
    if (kind === 'product' && isObj(link.product) && productIds.has(publishedId(String(link.product._ref)))) {
      return { ...empty, [`${prefix}kind`]: 'product', [`${prefix}product_id`]: publishedId(String(link.product._ref)) };
    }
    if (kind === 'category' && isObj(link.category) && categoryIds.has(publishedId(String(link.category._ref)))) {
      return { ...empty, [`${prefix}kind`]: 'category', [`${prefix}category_id`]: publishedId(String(link.category._ref)) };
    }
    if (kind) warn(`unresolvable ${String(kind)} link dropped`);
    return empty;
  }
  const linkRef = (link: unknown): Json | undefined => {
    const c = linkCols('', link);
    if (!c.kind) return undefined;
    return {
      kind: c.kind,
      ...(c.route ? { route: c.route } : {}),
      ...(c.product_id ? { productId: c.product_id } : {}),
      ...(c.category_id ? { categoryId: c.category_id } : {}),
    };
  };
  const ctaRef = (cta: unknown): Json | null => {
    if (!isObj(cta)) return null;
    const label = locJson(cta.label);
    const link = linkRef(cta.link);
    if (!label || !link) return null;
    return { label, link, ...(cta.variant === 'primary' || cta.variant === 'secondary' ? { variant: cta.variant } : {}) };
  };

  const stamps = (d: SanityDoc): Row => ({
    created_at: iso(d._createdAt) ?? iso(input.exportedAt),
    updated_at: iso(d._updatedAt) ?? iso(input.exportedAt),
  });

  // ----- categories -----------------------------------------------------------------------
  const sanityCategories = new Map<string, { published?: SanityDoc; draft?: SanityDoc }>();
  for (const d of docs.filter((x) => x._type === 'category')) {
    const e = sanityCategories.get(publishedId(d._id)) ?? {};
    if (d._id.startsWith('drafts.')) e.draft = d;
    else e.published = d;
    sanityCategories.set(publishedId(d._id), e);
  }
  const parentRefs = new Map<string, string | null>();
  for (const [id, e] of sanityCategories) {
    const d = (e.published ?? e.draft) as SanityDoc;
    parentRefs.set(id, isObj(d.parent) && typeof d.parent._ref === 'string' ? publishedId(d.parent._ref) : null);
  }
  const orderedCategoryIds = [...sanityCategories.keys()].sort((a, b) => Number(parentRefs.get(a) !== null) - Number(parentRefs.get(b) !== null));
  for (const id of orderedCategoryIds) {
    const e = sanityCategories.get(id) as { published?: SanityDoc; draft?: SanityDoc };
    const d = (e.published ?? e.draft) as SanityDoc;
    const published = e.published !== undefined;
    const slug = isObj(d.slug) ? text(d.slug.current) : null;
    if (!slug) {
      warn(`category ${id} has no slug and was skipped`);
      continue;
    }
    const title = L(d.title);
    const description = L(d.description);
    const parent = parentRefs.get(id);
    writer.insert('categories', {
      id,
      sanity_id: d._id,
      sanity_rev: d._rev ?? null,
      source: 'sanity',
      slug,
      title_is: title.is ?? title.en ?? slug,
      title_en: title.en,
      description_is: description.is,
      description_en: description.en,
      parent_id: parent && sanityCategories.has(parent) ? parent : null,
      sort_order: Math.round(num(d.order) ?? 9999),
      visible: bool01(d.visible, 1),
      show_in_menu: bool01(d.showInMenu, 1),
      featured: bool01(d.featured, 0),
      status: published ? 'published' : 'draft',
      archived: bool01(d.archived, 0),
      ...slot('image', d.image, 'category', id, 'image'),
      ...slot('hero', d.heroImage, 'category', id, 'heroImage'),
      ...slot('hero_mobile', d.heroMobileImage, 'category', id, 'heroMobileImage'),
      legacy_source: isObj(d.source) ? JSON.stringify(d.source) : null,
      legal_restriction: null,
      ...stamps(d),
    });
    aliases.push({ alias: `aroma-cat-${slug}`, entity_type: 'category', entity_id: id, source: 'repository' });
  }

  // ----- products -------------------------------------------------------------------------
  const sanityProducts = new Map<string, { published?: SanityDoc; draft?: SanityDoc }>();
  for (const d of docs.filter((x) => x._type === 'product')) {
    const e = sanityProducts.get(publishedId(d._id)) ?? {};
    if (d._id.startsWith('drafts.')) e.draft = d;
    else e.published = d;
    sanityProducts.set(publishedId(d._id), e);
  }
  const productBySlug = new Map<string, string>();
  for (const [id, e] of sanityProducts) {
    const s = productSlug((e.published ?? e.draft) as SanityDoc);
    if (s) productBySlug.set(s, id);
  }
  const catIdOfSlug = new Map<string, string>();
  for (const [id, e] of sanityCategories) {
    const s = isObj(((e.published ?? e.draft) as SanityDoc).slug) ? text((((e.published ?? e.draft) as SanityDoc).slug as Json).current) : null;
    if (s) catIdOfSlug.set(s, id);
  }

  const approvedIds: string[] = [];
  let restrictedProducts = 0;
  const baseTime = Date.parse('2026-12-07T00:00:00.000Z');

  // 1. The reviewed repository catalog (what the site shows today), in catalog order.
  input.repoProducts.forEach((p, index) => {
    const id = productBySlug.get(p.slug) ?? `product-${p.slug}`;
    const sanityDoc = sanityProducts.get(id)?.published;
    if (legalExclusionTier({ id, slug: p.slug })) throw new Error(`repository product ${p.slug} is on the legal exclusion list; refusing to publish it`);
    const categories = p.categories.map((slug) => {
      const cid = catIdOfSlug.get(slug);
      if (!cid) throw new Error(`product ${p.slug}: category ${slug} does not exist in Sanity`);
      return cid;
    });
    const mediaIds = p.images.map((img) => ensureStaticMedia(img));
    const publishedAt = text(sanityDoc?.publishedAt) ?? p.publishedAt;
    const source: Json = {
      title: locJson(p.title),
      slug: { current: p.slug },
      shortDescription: locJson(p.short),
      description: { is: p.description.is.join('\n\n'), en: p.description.en.join('\n\n') },
      categories: categories.map((c) => ({ _ref: c })),
      price: p.price,
      ...(p.salePrice !== undefined ? { salePrice: p.salePrice } : {}),
      images: p.images.map((img, i) => ({ asset: { _ref: mediaIds[i] }, alt: locJson(img.alt) })),
    };
    const hash = contentHash('product', source);
    const created = new Date(baseTime + index).toISOString();
    writer.insert('products', {
      id,
      sanity_id: sanityDoc?._id ?? null,
      sanity_rev: sanityDoc?._rev ?? null,
      source: 'repository',
      slug: p.slug,
      sku: null,
      title_is: p.title.is,
      title_en: p.title.en,
      short_description_is: p.short.is,
      short_description_en: p.short.en,
      description_is: p.description.is.join('\n\n'),
      description_en: p.description.en.join('\n\n'),
      details: null,
      price: p.price,
      sale_price: p.salePrice ?? null,
      on_sale: null,
      sale_start: null,
      sale_end: null,
      availability: p.availability,
      featured: p.featured ? 1 : 0,
      is_new: p.isNew ? 1 : 0,
      hidden: 0,
      published_at: publishedAt,
      status: 'published',
      archived: 0,
      approval_status: 'approved',
      approval_scheme: 'repository',
      approval_content_hash: hash,
      approval_signature: null,
      approved_by: p.approval.by,
      approved_at: p.approval.date,
      approval_source: JSON.stringify(source),
      // Set after the relations exist (the 0004 triggers clear it while they are inserted).
      substantive_hash: null,
      review_note: null,
      legal_restriction: null,
      legal_restriction_tier: null,
      created_at: created,
      updated_at: created,
    });
    approvedIds.push(id);
    aliases.push({ alias: p.id, entity_type: 'product', entity_id: id, source: 'repository' });
    categories.forEach((cid, position) => writer.insert('product_categories', { product_id: id, category_id: cid, position, is_primary: 0 }));
    p.images.forEach((img, position) => {
      writer.insert('product_media', {
        product_id: id,
        position,
        media_id: mediaIds[position],
        item_key: null,
        alt_is: img.alt.is,
        alt_en: img.alt.en,
        hotspot: null,
        crop: null,
      });
      ref(mediaIds[position] as string, 'product', id, `gallery[${position}]`);
    });
    writer.insert('product_variants', { id: `${id}:default`, product_id: id, position: 0, is_default: 1, active: 1, price: null, sale_price: null });
    // How the Sanity copy compares (informational; the repository record is what the site shows).
    if (sanityDoc) {
      const same =
        L(sanityDoc.title).is === p.title.is &&
        num(sanityDoc.price) === p.price &&
        (num(sanityDoc.salePrice) ?? undefined) === p.salePrice &&
        arr(sanityDoc.images).length === p.images.length;
      if (!same) warn(`Sanity copy of ${p.slug} differs from the repository record (repository record migrated)`);
    }
  });

  // 2. Every other Sanity product (drafts, restricted): migrated as unpublished drafts.
  for (const [id, e] of sanityProducts) {
    if (input.repoProducts.some((p) => (productBySlug.get(p.slug) ?? `product-${p.slug}`) === id)) continue;
    const d = (e.published ?? e.draft) as SanityDoc;
    const slug = productSlug(d);
    if (!slug) {
      warn(`product ${id} has no slug and was skipped`);
      continue;
    }
    const tier = tierOf(d);
    if (tier) restrictedProducts++;
    const title = L(d.title);
    const short = L(d.shortDescription);
    const description = L(d.description);
    const cats = arr(d.categories)
      .map((c) => (typeof c._ref === 'string' ? publishedId(c._ref) : null))
      .filter((c): c is string => c !== null && sanityCategories.has(c));
    const images = arr(d.images);
    const price = num(d.price);
    if (price === null || !title.is) {
      warn(`product ${id} lacks a title or price and was skipped`);
      continue;
    }
    // Product documents that are published and approved in Sanity (none today) keep their record.
    const approval = isObj(d.approval) ? d.approval : null;
    const signed = d.approvalStatus === 'approved' && approval && text(approval.signature) && text(approval.contentHash) && text(approval.approvedBy) && text(approval.approvedAt);
    const makePublic = Boolean(signed) && e.published !== undefined && !tier && d.archived !== true && d.hidden !== true;
    writer.insert('products', {
      id,
      sanity_id: d._id,
      sanity_rev: d._rev ?? null,
      source: 'sanity',
      slug,
      sku: null,
      title_is: title.is,
      title_en: title.en,
      short_description_is: short.is,
      short_description_en: short.en,
      description_is: description.is,
      description_en: description.en,
      details: arr(d.details).length
        ? JSON.stringify(arr(d.details).map((x) => ({ label: locJson(x.label) ?? {}, value: locJson(x.value) ?? {} })))
        : null,
      price: Math.round(price),
      sale_price: num(d.salePrice) !== null ? Math.round(num(d.salePrice) as number) : null,
      on_sale: typeof d.onSale === 'boolean' ? (d.onSale ? 1 : 0) : null,
      sale_start: text(d.saleStart),
      sale_end: text(d.saleEnd),
      availability: ['in_stock', 'low_stock', 'out_of_stock', 'preorder'].includes(String(d.availability)) ? d.availability : 'out_of_stock',
      featured: bool01(d.featured, 0),
      is_new: bool01(d.isNew, 0),
      hidden: bool01(d.hidden, 0),
      published_at: text(d.publishedAt),
      status: makePublic ? 'published' : 'draft',
      archived: bool01(d.archived, 0),
      approval_status: makePublic ? 'approved' : d.approvalStatus === 'rejected' ? 'rejected' : 'pending',
      approval_scheme: makePublic ? 'sanity-v1' : null,
      approval_content_hash: makePublic ? approval?.contentHash : null,
      approval_signature: makePublic ? approval?.signature : null,
      approved_by: makePublic ? approval?.approvedBy : null,
      approved_at: makePublic ? approval?.approvedAt : null,
      approval_source: makePublic ? JSON.stringify(pickApprovalSource(d)) : null,
      substantive_hash: null,
      review_note: text(d.reviewNote),
      legal_restriction: tier ? LEGAL_TIER_REASONS[tier] : null,
      legal_restriction_tier: tier ?? null,
      ...stamps(d),
    });
    if (makePublic) approvedIds.push(id);
    cats.forEach((cid, position) =>
      writer.insert('product_categories', { product_id: id, category_id: cid, position, is_primary: isObj(d.primaryCategory) && publishedId(String(d.primaryCategory._ref)) === cid ? 1 : 0 }),
    );
    images.forEach((img, position) => {
      const r = readImage(img);
      if (!r) return;
      const mid = ensureSanityMedia(r.ref);
      ref(mid, 'product', id, `gallery[${position}]`);
      writer.insert('product_media', {
        product_id: id,
        position,
        media_id: mid,
        item_key: text(img._key),
        alt_is: r.alt.is,
        alt_en: r.alt.en,
        hotspot: r.hotspot ? JSON.stringify(r.hotspot) : null,
        crop: r.crop ? JSON.stringify(r.crop) : null,
      });
    });
    writer.insert('product_variants', { id: `${id}:default`, product_id: id, position: 0, is_default: 1, active: 1, price: null, sale_price: null });
  }

  // ----- pages (home + general/legal) -----------------------------------------------------
  const pageSpecs: { doc: SanityDoc; key: string }[] = [];
  const home = byId.get('homePage');
  if (home) pageSpecs.push({ doc: home, key: 'home' });
  for (const d of ofType('page', false)) if (text(d.key)) pageSpecs.push({ doc: d, key: d.key as string });

  for (const { doc: d, key } of pageSpecs) {
    const id = d._id;
    const isHome = key === 'home';
    const title = L(d.title);
    const intro = L(d.intro);
    const body = isObj(d.body) ? d.body : {};
    const isLegal = d.isLegal === true;
    const hero = isObj(d.hero) ? d.hero : {};
    const heroSettings: Json = {};
    if (isHome && isObj(d.hero)) {
      const h = d.hero;
      const motion: Json = {};
      if (isObj(h.motion)) for (const k of ['enabled', 'preset', 'speed', 'sceneDuration', 'autoRotate', 'transitionSeconds']) if (h.motion[k] !== undefined) motion[k] = h.motion[k];
      heroSettings.motion = motion;
      if (isObj(h.video)) {
        const fileMediaIdValue = fileMediaId(h.video.file, 'page', id, 'hero.video');
        const poster = imageRef(h.video.poster, 'page', id, 'hero.video.poster');
        heroSettings.video = { ...(fileMediaIdValue ? { fileMediaId: fileMediaIdValue } : {}), ...(poster ? { poster } : {}) };
      }
      for (const k of ['visualPreset', 'animationIntensity', 'backgroundTreatment']) if (text(h[k])) heroSettings[k] = h[k];
    }
    writer.insert('pages', {
      id,
      sanity_id: d._id,
      sanity_rev: d._rev ?? null,
      source: 'sanity',
      key,
      title_is: title.is,
      title_en: title.en,
      intro_is: intro.is,
      intro_en: intro.en,
      body_is: Array.isArray(body.is) ? JSON.stringify(body.is) : null,
      body_en: Array.isArray(body.en) ? JSON.stringify(body.en) : null,
      is_legal: isLegal ? 1 : 0,
      page_status: d.status === 'approved' ? 'approved' : 'draft',
      legal_approved_by: text(d.approvedBy),
      legal_approved_at: text(d.approvedAt),
      hero_visible: isHome ? 1 : bool01(hero.visible, 1),
      ...(isHome ? slot('hero', undefined, 'page', id, 'hero') : slot('hero', hero.image, 'page', id, 'hero.image')),
      ...(isHome ? slot('hero_mobile', undefined, 'page', id, 'hero.mobileImage') : slot('hero_mobile', hero.mobileImage, 'page', id, 'hero.mobileImage')),
      hero_settings: isHome ? JSON.stringify(heroSettings) : null,
      status: 'published',
      archived: 0,
      approval_status: 'pending',
      ...stamps(d),
    });

    if (isHome) {
      arr(isObj(d.hero) ? d.hero.scenes : []).forEach((scene, position) => {
        const key2 = text(scene._key) ?? `scene-${position}`;
        const sid = `${id}:${key2}`;
        const headline = L(scene.headline);
        const description = L(scene.description);
        const eyebrow = L(scene.eyebrow);
        const layers = arr(scene.layers).map((layer, li) => ({
          key: text(layer._key) ?? `layer-${li}`,
          ...(imageRef(layer.image, 'page', id, `hero.scenes[${key2}].layers[${li}]`) ? { image: imageRef(layer.image, 'page', id, `hero.scenes[${key2}].layers[${li}]`) } : {}),
          ...(text(layer.art) ? { art: layer.art } : {}),
          ...(text(layer.slot) ? { slot: layer.slot } : {}),
          ...(text(layer.depth) ? { depth: layer.depth } : {}),
          ...(text(layer.size) ? { size: layer.size } : {}),
          ...(layer.hideOnMobile === true ? { hideOnMobile: true } : {}),
        }));
        writer.insert('hero_slides', {
          id: sid,
          page_id: id,
          key: key2,
          position,
          visible: 1,
          eyebrow_is: eyebrow.is,
          eyebrow_en: eyebrow.en,
          headline_is: headline.is,
          headline_en: headline.en,
          description_is: description.is,
          description_en: description.en,
          primary_cta: ctaRef(scene.primaryCta) ? JSON.stringify(ctaRef(scene.primaryCta)) : null,
          secondary_cta: ctaRef(scene.secondaryCta) ? JSON.stringify(ctaRef(scene.secondaryCta)) : null,
          ...slot('image', scene.image, 'page', id, `hero.scenes[${key2}].image`),
          ...slot('mobile', scene.mobileImage, 'page', id, `hero.scenes[${key2}].mobileImage`),
          layers: JSON.stringify(layers),
          lighting: text(scene.lighting),
          ...stamps(d),
        });
      });
    }

    arr(d.sections).forEach((s, position) => {
      const skey = text(s._key) ?? `section-${position}`;
      const sid = `${id}:${skey}`;
      const type = isHome ? text(s.type) : PAGE_SECTION_TYPE_BY_SCHEMA[String(s._type)];
      if (!type) {
        warn(`section ${sid} has an unknown type (${String(s._type)}) and was skipped`);
        return;
      }
      const eyebrow = L(s.eyebrow);
      const stitle = L(s.title);
      const sintro = L(s.intro);
      const sbody = L(s.body);
      const data: Json = {};
      const cta = ctaRef(s.cta);
      if (cta) data.cta = cta;
      if (s.mediaSide === 'left' || s.mediaSide === 'right') data.mediaSide = s.mediaSide;
      if (arr(s.cards).length) {
        data.cards = arr(s.cards).map((c, ci) => ({
          key: text(c._key) ?? `card-${ci}`,
          ...(text(c.icon) ? { icon: c.icon } : {}),
          ...(locJson(c.title) ? { title: locJson(c.title) } : {}),
          ...(locJson(c.text) ? { text: locJson(c.text) } : {}),
          ...(locJson(c.highlight) ? { highlight: locJson(c.highlight) } : {}),
          ...(imageRef(c.image, 'page', id, `sections[${skey}].cards[${ci}].image`) ? { image: imageRef(c.image, 'page', id, `sections[${skey}].cards[${ci}].image`) } : {}),
        }));
      }
      if (locJson(s.note)) data.note = locJson(s.note);
      if (s.decoration === 'route' || s.decoration === 'none') data.decoration = s.decoration;
      const video = fileMediaId(s.video, 'page', id, `sections[${skey}].video`);
      if (video) data.video = { fileMediaId: video };
      const poster = imageRef(s.poster, 'page', id, `sections[${skey}].poster`);
      if (poster) data.poster = poster;
      const images = arr(s.images).map((im, ii) => imageRef(im, 'page', id, `sections[${skey}].images[${ii}]`)).filter((x): x is Json => x !== undefined);
      if (images.length) data.images = images;
      writer.insert('page_sections', {
        id: sid,
        page_id: id,
        key: skey,
        position,
        type,
        visible: bool01(s.visible, 1),
        eyebrow_is: eyebrow.is,
        eyebrow_en: eyebrow.en,
        title_is: stitle.is,
        title_en: stitle.en,
        intro_is: sintro.is,
        intro_en: sintro.en,
        body_is: sbody.is,
        body_en: sbody.en,
        layout: text(s.layout),
        lighting: text(s.lighting),
        art: text(s.art),
        visual_preset: text(s.visualPreset),
        animation_intensity: text(s.animationIntensity),
        background_treatment: text(s.backgroundTreatment),
        item_limit: num(s.limit) !== null && (num(s.limit) as number) > 0 ? Math.floor(num(s.limit) as number) : null,
        ...slot('image', s.image, 'page', id, `sections[${skey}].image`),
        ...slot('mobile', s.mobileImage, 'page', id, `sections[${skey}].mobileImage`),
        data: JSON.stringify(data),
        ...stamps(d),
      });
      arr(s.products).forEach((p, pi) => {
        const pid = typeof p._ref === 'string' ? publishedId(p._ref) : null;
        if (pid && productIds.has(pid)) writer.insert('section_products', { section_id: sid, position: pi, product_id: pid });
      });
      arr(s.tiles).forEach((t, ti) => {
        const tkey = text(t._key) ?? `tile-${ti}`;
        const eb = L(t.eyebrow);
        const tt = L(t.title);
        const td = L(t.description);
        const shot = isObj(t.productShot) ? t.productShot : null;
        const shotProduct = shot && isObj(shot.product) && typeof shot.product._ref === 'string' ? publishedId(shot.product._ref) : null;
        const tpath = `sections[${skey}].tiles[${tkey}]`;
        writer.insert('bento_tiles', {
          id: `${sid}:${tkey}`,
          section_id: sid,
          key: tkey,
          position: ti,
          visible: bool01(t.visible, 1),
          eyebrow_is: eb.is,
          eyebrow_en: eb.en,
          title_is: tt.is,
          title_en: tt.en,
          description_is: td.is,
          description_en: td.en,
          ...slot('image', t.image, 'page', id, `${tpath}.image`),
          ...slot('mobile', t.mobileImage, 'page', id, `${tpath}.mobileImage`),
          ...slot('foreground', t.foreground, 'page', id, `${tpath}.foreground`),
          product_id: shotProduct && productIds.has(shotProduct) ? shotProduct : null,
          ...slot('product_cutout', shot?.cutout, 'page', id, `${tpath}.productShot.cutout`),
          product_position: shot ? text(shot.position) : null,
          product_mobile_position: shot ? text(shot.mobilePosition) : null,
          product_scale: shot ? text(shot.scale) : null,
          ...linkCols('link_', t.link),
          art: text(t.art),
          size: text(t.size),
          aspect: text(t.aspect),
          overlay: text(t.overlay),
          text_placement: text(t.textPlacement),
          lighting: text(t.lighting),
          motion: text(t.motion),
          animation_intensity: text(t.animationIntensity),
          ...stamps(d),
        });
      });
    });

    if (isObj(d.seo)) writeSeo('page', id, d.seo);
  }

  function writeSeo(entityType: string, entityId: string, seo: Json) {
    const t = L(seo.title);
    const dsc = L(seo.description);
    const og = readImage(seo.ogImage);
    if (!t.is && !t.en && !dsc.is && !dsc.en && !og && seo.noIndex !== true) return;
    writer.insert('seo', {
      entity_type: entityType,
      entity_id: entityId,
      title_is: t.is,
      title_en: t.en,
      description_is: dsc.is,
      description_en: dsc.en,
      no_index: seo.noIndex === true ? 1 : 0,
      ...slot('og', seo.ogImage, entityType === 'settings' ? 'settings' : entityType, entityId, 'seo.ogImage'),
    });
  }
  for (const [id, e] of sanityCategories) {
    const d = (e.published ?? e.draft) as SanityDoc;
    if (isObj(d.seo)) writeSeo('category', id, d.seo);
  }
  for (const [id, e] of sanityProducts) {
    const d = (e.published ?? e.draft) as SanityDoc;
    // Repository products have no SEO overrides (title and short description are the defaults).
    if (isObj(d.seo) && !input.repoProducts.some((p) => (productBySlug.get(p.slug) ?? `product-${p.slug}`) === id)) writeSeo('product', id, d.seo);
  }

  // ----- navigation -----------------------------------------------------------------------
  const navDoc = byId.get('navigation');
  arr(navDoc?.main).forEach((item, position) => {
    const key = text(item._key) ?? `item-${position}`;
    const id = `nav:main:${key}`;
    const label = L(item.label);
    const kids = arr(item.children);
    writer.insert('navigation_items', {
      id,
      menu: 'main',
      parent_id: null,
      key,
      position,
      label_is: label.is,
      label_en: label.en,
      ...linkCols('link_', item.link),
      category_menu: key === 'Categories' && kids.length === 0 ? 1 : 0,
      visible: 1,
      sanity_document: 'navigation',
      ...stamps(navDoc as SanityDoc),
    });
    kids.forEach((child, ci) => {
      const ckey = text(child._key) ?? `child-${ci}`;
      const cl = L(child.label);
      writer.insert('navigation_items', {
        id: `${id}:${ckey}`,
        menu: 'main',
        parent_id: id,
        key: ckey,
        position: ci,
        label_is: cl.is,
        label_en: cl.en,
        ...linkCols('link_', child.link),
        category_menu: 0,
        visible: 1,
        sanity_document: 'navigation',
        ...stamps(navDoc as SanityDoc),
      });
    });
  });
  const footerDoc = byId.get('footer');
  arr(footerDoc?.columns).forEach((col, position) => {
    const key = text(col._key) ?? `column-${position}`;
    const id = `nav:footer:${key}`;
    const label = L(col.title);
    writer.insert('navigation_items', {
      id,
      menu: 'footer',
      parent_id: null,
      key,
      position,
      label_is: label.is,
      label_en: label.en,
      link_kind: null,
      link_route: null,
      link_product_id: null,
      link_category_id: null,
      category_menu: 0,
      visible: 1,
      sanity_document: 'footer',
      ...stamps(footerDoc as SanityDoc),
    });
    arr(col.links).forEach((link, li) => {
      const lkey = text(link._key) ?? `link-${li}`;
      const ll = L(link.label);
      writer.insert('navigation_items', {
        id: `${id}:${lkey}`,
        menu: 'footer',
        parent_id: id,
        key: lkey,
        position: li,
        label_is: ll.is,
        label_en: ll.en,
        ...linkCols('link_', link.link),
        category_menu: 0,
        visible: 1,
        sanity_document: 'footer',
        ...stamps(footerDoc as SanityDoc),
      });
    });
  });

  // ----- settings, FAQ, announcements, redirects ------------------------------------------
  const settingDoc = (id: string, value: Json | null) => {
    const d = byId.get(id);
    if (!d || !value) return;
    writer.insert('settings', { key: id, value: JSON.stringify(value), sanity_id: d._id, sanity_rev: d._rev ?? null, status: 'published', ...stamps(d) });
  };
  const ss = byId.get('siteSettings');
  if (ss) {
    settingDoc('siteSettings', { siteName: locJson(ss.siteName) ?? {}, tagline: locJson(ss.tagline) ?? {}, description: locJson(ss.description) ?? {} });
    if (isObj(ss.seo)) writeSeo('settings', 'siteSettings', ss.seo);
  }
  const ci = byId.get('contactInfo');
  if (ci) {
    const hours = arr(ci.openingHours).map((h) => ({ label: locJson(h.label) ?? {}, value: locJson(h.value) ?? {} }));
    const social = arr(ci.social)
      .filter((s) => ['instagram', 'facebook', 'tiktok'].includes(String(s.network)) && text(s.url))
      .map((s) => ({ network: s.network, url: s.url }));
    settingDoc('contactInfo', {
      verified: ci.verified === true,
      ...(text(ci.companyName) ? { companyName: ci.companyName } : {}),
      ...(text(ci.registrationId) ? { registrationId: ci.registrationId } : {}),
      ...(text(ci.email) ? { email: ci.email } : {}),
      ...(text(ci.phone) ? { phone: ci.phone } : {}),
      ...(Array.isArray(ci.addressLines) ? { addressLines: ci.addressLines.filter((x): x is string => typeof x === 'string' && x.trim() !== '') } : {}),
      ...(hours.length ? { openingHours: hours } : {}),
      ...(social.length ? { social } : {}),
    });
  }
  if (footerDoc) settingDoc('footer', { note: locJson(footerDoc.note) ?? {} });

  for (const d of ofType('faqItem', false)) {
    const q = L(d.question);
    const a = L(d.answer);
    const g = L(d.group);
    if (!q.is || !a.is) {
      warn(`faq ${d._id} lacks a question or answer and was skipped`);
      continue;
    }
    writer.insert('faq_items', {
      id: d._id,
      sanity_id: d._id,
      sanity_rev: d._rev ?? null,
      source: 'sanity',
      question_is: q.is,
      question_en: q.en,
      answer_is: a.is,
      answer_en: a.en,
      group_is: g.is,
      group_en: g.en,
      sort_order: num(d.order) !== null ? Math.round(num(d.order) as number) : null,
      status: 'published',
      ...stamps(d),
    });
  }
  for (const d of ofType('announcement', false)) {
    const t = L(d.title);
    const b = L(d.body);
    if (!t.is) continue;
    writer.insert('announcements', {
      id: d._id,
      sanity_id: d._id,
      sanity_rev: d._rev ?? null,
      source: 'sanity',
      title_is: t.is,
      title_en: t.en,
      body_is: b.is,
      body_en: b.en,
      cta: ctaRef(d.cta) ? JSON.stringify(ctaRef(d.cta)) : null,
      starts_at: text(d.startsAt),
      ends_at: text(d.endsAt),
      status: 'published',
      ...stamps(d),
    });
  }
  const seenFrom = new Set<string>();
  input.redirects.forEach((r, position) => {
    const to = r.destination;
    if (!r.source.startsWith('/') || !(to.startsWith('/') || to.startsWith('https://')) || r.source === to || seenFrom.has(r.source)) {
      warn(`redirect ${r.source} skipped (invalid or duplicate)`);
      return;
    }
    seenFrom.add(r.source);
    writer.insert('redirects', { from_path: r.source, to_path: to, permanent: r.permanent ? 1 : 0, position, source: 'repository', active: 1 });
  });

  // ----- bookkeeping tables ---------------------------------------------------------------
  const seenAlias = new Set<string>();
  for (const a of aliases) {
    const k = `${a.entity_type}|${a.alias}`;
    if (seenAlias.has(k)) continue;
    seenAlias.add(k);
    writer.insert('entity_aliases', a);
  }
  const mediaOrder = [...mediaRows.values()];
  // Static rows first, then Sanity rows: purely for readability.
  mediaOrder.sort((x, y) => String(x.storage).localeCompare(String(y.storage)) || String(x.id).localeCompare(String(y.id)));
  const mediaInserts: string[] = [];
  for (const row of mediaOrder) {
    const cols = Object.keys(row);
    mediaInserts.push(`INSERT INTO media (${cols.join(', ')}) VALUES (${cols.map((c) => sqlLiteral(row[c])).join(', ')});`);
  }
  sections.media = mediaInserts;
  expected.media = mediaOrder.length;
  for (const row of [...mediaRefs.values()]) writer.insert('media_references', row);
  const sanity: TransformResult['sanity'] = {};
  for (const { doc, raw } of input.docs) {
    const bucket = (sanity[doc._type] ??= { published: 0, drafts: 0 });
    if (doc._id.startsWith('drafts.')) bucket.drafts++;
    else bucket.published++;
    if (doc._type.startsWith('sanity.') || doc._type.startsWith('system.')) continue;
    writer.insert('sanity_documents', {
      sanity_id: doc._id,
      type: doc._type,
      rev: doc._rev ?? '',
      document: raw,
      sha256: sha256Hex(raw),
      exported_at: input.exportedAt,
    });
  }

  // ----- assemble -------------------------------------------------------------------------
  const order = [
    'media',
    'categories',
    'products',
    'product_variants',
    'product_categories',
    'product_media',
    'seo',
    'pages',
    'page_sections',
    'section_products',
    'hero_slides',
    'bento_tiles',
    'navigation_items',
    'settings',
    'faq_items',
    'announcements',
    'redirects',
    'entity_aliases',
    'media_references',
    'sanity_documents',
  ];
  const lines: string[] = [
    '-- Sanity -> D1 import (generated by scripts/d1/migrate-sanity.ts). Replaces the rows this import owns.',
    ...DELETE_ORDER.map((d) => d),
  ];
  for (const t of order) lines.push(...(sections[t] ?? []));
  for (const id of approvedIds) {
    lines.push(`UPDATE products SET substantive_hash = approval_content_hash WHERE id = ${sqlLiteral(id)};`);
  }
  expected.products_approved = approvedIds.length;
  for (const t of order) expected[t] ??= 0;

  const sql = lines.join('\n') + '\n';
  const maxStatementBytes = Math.max(...lines.map((l) => Buffer.byteLength(l, 'utf8')));
  return { sql, statements: lines, expected, sanity, media: [...mediaPlan.values()], restrictedProducts, mediaAliases: aliases.filter((a) => a.entity_type === 'media').length, warnings, maxStatementBytes };
}

/** The Sanity-shaped fields a sanity-v1 approval covers, verbatim (approval.ts SUBSTANTIVE_FIELDS). */
function pickApprovalSource(d: SanityDoc): Json {
  const out: Json = {};
  for (const f of ['title', 'slug', 'shortDescription', 'description', 'categories', 'primaryCategory', 'details', 'price', 'salePrice', 'onSale', 'saleStart', 'saleEnd', 'images', 'seo']) {
    if (d[f] !== undefined) out[f] = d[f];
  }
  return out;
}

const PAGE_SECTION_TYPE_BY_SCHEMA: Record<string, string> = {
  pageImageFeature: 'imageFeature',
  pageInfoCards: 'infoCards',
  pageImageBand: 'imageBand',
  pageAnimatedMedia: 'animatedMedia',
  pageGallery: 'gallery',
};

/** Children first. Only rows with source <> 'cms' are removed from the tables that have a source column. */
export const DELETE_ORDER = [
  'DELETE FROM media_references;',
  'DELETE FROM bento_tiles;',
  'DELETE FROM section_products;',
  'DELETE FROM page_sections;',
  'DELETE FROM hero_slides;',
  'DELETE FROM seo;',
  "DELETE FROM pages WHERE source <> 'cms';",
  'DELETE FROM navigation_items WHERE parent_id IS NOT NULL;',
  'DELETE FROM navigation_items;',
  'DELETE FROM settings;',
  "DELETE FROM faq_items WHERE source <> 'cms';",
  "DELETE FROM announcements WHERE source <> 'cms';",
  "DELETE FROM redirects WHERE source = 'repository';",
  "DELETE FROM content_drafts WHERE origin <> 'cms';",
  'DELETE FROM product_media;',
  'DELETE FROM product_categories;',
  'DELETE FROM inventory;',
  'DELETE FROM product_variants;',
  "DELETE FROM products WHERE source <> 'cms';",
  "DELETE FROM categories WHERE source <> 'cms';",
  "DELETE FROM entity_aliases WHERE source <> 'cms';",
  "DELETE FROM media WHERE source <> 'upload';",
  'DELETE FROM sanity_documents;',
];

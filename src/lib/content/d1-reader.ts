/**
 * Read-only access to the D1 content database (`aromaiceland-db`) producing the website's
 * content model. Framework-free (no Next.js, no bindings): the Worker wiring (caching, draft
 * preview, outage snapshot) is src/lib/content/d1-provider.ts; the unit tests run this against
 * the real migrations on node:sqlite.
 *
 * Reads only the public views (`public_products`, `public_categories`, `public_product_categories`,
 * `public_product_media`) and the site tables (db/SCHEMA.md "Read paths"), never the administration
 * tables. Every product additionally passes the per-record approval gate (src/lib/d1/approval.ts:
 * sanity-v1, d1-v1, repository; an unknown scheme fails closed). With `preview` (signed CMS draft
 * preview only) unapproved and unpublished records are read from the base tables instead; legally
 * restricted records are never read in either mode.
 */
import { passesD1ApprovalGate, type ApprovalColumns, type GateOptions } from '@/lib/d1/approval';
import type { D1DatabaseLike } from '@/lib/d1/database';
import { isStaticMediaPath, parseMediaUploadKey } from '@/lib/d1/media';
import { parseMerchantPolicy } from '@/lib/structured-data/merchant-listing';
import type {
  Announcement,
  Availability,
  BentoTile,
  Category,
  Cta,
  FaqItem,
  Hero,
  HeroLayer,
  HeroScene,
  HomePage,
  HomeSection,
  HomeSectionType,
  ImageAsset,
  Locale,
  MerchantPolicy,
  Navigation,
  Page,
  PageHero,
  PageKey,
  PageSection,
  Product,
  ProductIndexEntry,
  Seo,
  SiteSettings,
} from './types';
import {
  isAnnouncementActive,
  mapContactInfo,
  mapCta,
  mapHeroMotion,
  mapNavItems,
  mapPortableText,
  mapInternalHref,
  normalizeSalePrice,
  optStr,
  pickPreset,
  presetOr,
  resolvePageStatus,
  splitParagraphs,
  str,
  type RawContact,
  type RawCta,
  type RawLink,
  type RawNavItem,
  type RawPortableBlock,
} from './mappers';
import {
  normalizeAspect,
  normalizeHeroVisual,
  normalizeIntensity,
  normalizeLighting,
  normalizeOverlay,
  normalizeProductFrame,
  normalizeProductMobilePosition,
  normalizeProductPosition,
  normalizeProductScale,
  normalizeSectionVisual,
  normalizeTextPlacement,
} from './presets';
import {
  BENTO_TILE_SIZES,
  HERO_ART_OPTIONS,
  HERO_LAYER_SLOTS,
  HOME_SECTION_TYPES,
  INFO_CARD_ICONS,
  LAYER_DEPTHS,
  LAYER_SIZES,
  PAGE_SECTION_TYPES,
  resolveSectionLayout,
  TILE_MOTIONS,
} from '@/sanity/schemaTypes/constants';

type Row = Record<string, unknown>;
type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const s = (r: Row, k: string): string | null => (typeof r[k] === 'string' ? (r[k] as string) : null);
const n = (r: Row, k: string): number | null => (typeof r[k] === 'number' && Number.isFinite(r[k]) ? (r[k] as number) : null);
const flag = (r: Row, k: string): boolean | null => (r[k] === 1 || r[k] === true ? true : r[k] === 0 || r[k] === false ? false : null);
const parse = (v: unknown): unknown => {
  if (typeof v !== 'string') return undefined;
  try {
    return JSON.parse(v);
  } catch {
    return undefined;
  }
};
const parseObj = (v: unknown): Json | undefined => {
  const p = parse(v);
  return isObj(p) ? p : undefined;
};
const parseArr = (v: unknown): unknown[] => {
  const p = parse(v);
  return Array.isArray(p) ? p : [];
};

/** Requested locale, falling back to Icelandic (SCHEMA.md "Translations"). */
export function pick(is: string | null, en: string | null, locale: Locale): string | null {
  if (locale === 'en' && en !== null && en !== '') return en;
  return is;
}
const lv = (r: Row, base: string, locale: Locale): string | null => pick(s(r, `${base}_is`), s(r, `${base}_en`), locale);
const lj = (v: unknown, locale: Locale): string | null => (isObj(v) ? pick(typeof v.is === 'string' ? v.is : null, typeof v.en === 'string' ? v.en : null, locale) : null);

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/* ------------------------------------------------------------------------------- images */

interface MediaRow {
  id: string;
  storage: string;
  key: string;
  width: number | null;
  height: number | null;
  lqip: string | null;
  alt_is: string | null;
  alt_en: string | null;
}

interface ImageUse {
  media: MediaRow | undefined;
  altIs: string | null;
  altEn: string | null;
  hotspot: Json | undefined;
  crop: Json | undefined;
}

/** Public URL of a media row, or undefined for anything that must not be served. */
function mediaUrl(m: MediaRow): string | undefined {
  if (m.storage === 'static') return isStaticMediaPath(m.key) ? m.key : undefined;
  if (m.storage === 'kv') {
    const match = /^\/media\/u\/(m\/[0-9a-f]{64}\/orig(?:\.[a-z0-9]{2,5})?)$/.exec(m.key);
    return match && parseMediaUploadKey(match[1] as string) ? m.key : undefined;
  }
  return undefined;
}

/** Image → `ImageAsset`, mirroring src/sanity/image.ts toImageAsset (crop dimensions, hotspot relative to the crop). */
function toImage(use: ImageUse, locale: Locale, fallbackAlt = ''): ImageAsset | undefined {
  const m = use.media;
  const url = m ? mediaUrl(m) : undefined;
  if (!m || !url) return undefined;
  const crop = use.crop;
  const cl = (k: string) => (typeof crop?.[k] === 'number' ? clamp01(crop[k] as number) : 0);
  const out: ImageAsset = { url, alt: (pick(use.altIs, use.altEn, locale) ?? pick(m.alt_is, m.alt_en, locale) ?? '').trim() || fallbackAlt };
  if (m.width && m.height) {
    out.width = Math.max(1, Math.round(m.width * (1 - cl('left') - cl('right'))));
    out.height = Math.max(1, Math.round(m.height * (1 - cl('top') - cl('bottom'))));
  }
  const hx = use.hotspot?.x;
  const hy = use.hotspot?.y;
  if (typeof hx === 'number' && typeof hy === 'number') {
    const spanX = 1 - cl('left') - cl('right');
    const spanY = 1 - cl('top') - cl('bottom');
    out.hotspot = { x: spanX > 0 ? clamp01((hx - cl('left')) / spanX) : clamp01(hx), y: spanY > 0 ? clamp01((hy - cl('top')) / spanY) : clamp01(hy) };
  }
  if (m.lqip) out.lqip = m.lqip;
  return out;
}

class Media {
  private constructor(private readonly byId: Map<string, MediaRow>) {}

  /** Loads the public (static / kv, not deleted) media rows with the given ids in one query. */
  static async load(db: D1DatabaseLike, ids: Iterable<string>): Promise<Media> {
    const list = [...new Set(ids)].filter(Boolean);
    const map = new Map<string, MediaRow>();
    if (list.length > 0) {
      const { results } = await db
        .prepare(
          `SELECT id, storage, key, width, height, lqip, alt_is, alt_en FROM media
           WHERE deleted_at IS NULL AND storage IN ('static', 'kv') AND id IN (SELECT value FROM json_each(?))`,
        )
        .bind(JSON.stringify(list))
        .all<MediaRow>();
      for (const row of results) map.set(row.id, row);
    }
    return new Media(map);
  }

  /** `<prefix>_media_id`, `_alt_is`, `_alt_en`, `_hotspot`, `_crop` columns of a row. */
  slot(r: Row, prefix: string, locale: Locale, fallbackAlt = ''): ImageAsset | undefined {
    const id = s(r, `${prefix}_media_id`);
    if (!id) return undefined;
    return toImage({ media: this.byId.get(id), altIs: s(r, `${prefix}_alt_is`), altEn: s(r, `${prefix}_alt_en`), hotspot: parseObj(r[`${prefix}_hotspot`]), crop: parseObj(r[`${prefix}_crop`]) }, locale, fallbackAlt);
  }

  /** ImageRef inside a JSON column. */
  ref(v: unknown, locale: Locale, fallbackAlt = ''): ImageAsset | undefined {
    if (!isObj(v) || typeof v.mediaId !== 'string') return undefined;
    const alt = isObj(v.alt) ? v.alt : {};
    return toImage(
      {
        media: this.byId.get(v.mediaId),
        altIs: typeof alt.is === 'string' ? alt.is : null,
        altEn: typeof alt.en === 'string' ? alt.en : null,
        hotspot: isObj(v.hotspot) ? v.hotspot : undefined,
        crop: isObj(v.crop) ? v.crop : undefined,
      },
      locale,
      fallbackAlt,
    );
  }

  /** URL of a media row (videos). */
  url(id: unknown): string | undefined {
    const m = typeof id === 'string' ? this.byId.get(id) : undefined;
    return m ? mediaUrl(m) : undefined;
  }

  /** From a joined row (public_product_media). */
  fromGallery(r: Row, locale: Locale, fallbackAlt: string): ImageAsset | undefined {
    return toImage(
      {
        media: { id: String(r.media_id), storage: String(r.storage), key: String(r.media_key), width: n(r, 'width'), height: n(r, 'height'), lqip: s(r, 'lqip'), alt_is: null, alt_en: null },
        altIs: s(r, 'alt_is'),
        altEn: s(r, 'alt_en'),
        hotspot: parseObj(r.hotspot),
        crop: parseObj(r.crop),
      },
      locale,
      fallbackAlt,
    );
  }
}

/** Every `<prefix>_media_id` of the rows plus every `mediaId` inside their JSON columns. */
function mediaIds(rows: Row[], prefixes: string[], jsonColumns: string[] = []): string[] {
  const ids = new Set<string>();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (isObj(v)) {
      for (const [k, x] of Object.entries(v)) {
        if ((k === 'mediaId' || k === 'fileMediaId') && typeof x === 'string') ids.add(x);
        else walk(x);
      }
    }
  };
  for (const r of rows) {
    for (const p of prefixes) {
      const id = s(r, `${p}_media_id`);
      if (id) ids.add(id);
    }
    for (const c of jsonColumns) walk(parse(r[c]));
  }
  return [...ids];
}

/* ------------------------------------------------------------------------------- reader */

export interface ReaderOptions {
  gate: GateOptions;
  /** Signed CMS draft preview: unpublished and unapproved records are visible (flagged), never cached. */
  preview: boolean;
}

interface Targets {
  /** Public products and categories by id → slug: links to anything else are dropped. */
  products: Map<string, string>;
  categories: Map<string, string>;
}

const AVAILABILITY: readonly Availability[] = ['in_stock', 'low_stock', 'out_of_stock', 'preorder'];

/**
 * Sold-out comes only from the manual flags (D-020): in_stock, out_of_stock, preorder. The CMS no
 * longer writes low_stock; an old value counts as in stock. Stock quantities are never read.
 */
export function normalizeAvailability(value: unknown): Availability {
  if (value === 'low_stock') return 'in_stock';
  return AVAILABILITY.includes(value as Availability) ? (value as Availability) : 'out_of_stock';
}
const HOME_SECTION_VALUES: readonly string[] = HOME_SECTION_TYPES.map((t) => t.value);

export class D1Missing extends Error {}
const missing = (doc: string) => new D1Missing(`[d1] Required content "${doc}" is missing or unpublished.`);

/** Statuses a record may have to be shown: published (or due scheduled) publicly, anything in preview. */
const livePage = (preview: boolean) => (preview ? '' : `AND (status = 'published' OR (status = 'scheduled' AND julianday(scheduled_at) <= julianday('now')))`);

export function createD1Reader(db: D1DatabaseLike, opts: ReaderOptions) {
  const { preview, gate } = opts;

  /* ---------------------------------------------------------------- shared lookups */

  /** `only`: just the products with these slugs (one product page reads one row, not the catalog). */
  async function publicProductRows(only?: readonly string[]): Promise<Row[]> {
    const order = 'ORDER BY published_at DESC, created_at ASC, id ASC';
    const bySlug = only ? `slug IN (${only.map(() => '?').join(',') || 'NULL'})` : '';
    const { results } = preview
      ? await db
          .prepare(`SELECT * FROM products WHERE archived = 0 AND hidden = 0 AND legal_restriction IS NULL ${bySlug && `AND ${bySlug}`} ${order}`)
          .bind(...(only ?? []))
          .all<Row>()
      : await db.prepare(`SELECT * FROM public_products ${bySlug && `WHERE ${bySlug}`} ${order}`).bind(...(only ?? [])).all<Row>();
    // The SQL view is the first half of the rule; the signature check is the second (db/SCHEMA.md).
    if (preview) return results;
    const ok = await Promise.all(results.map((r) => passesD1ApprovalGate('product', r as unknown as ApprovalColumns, gate)));
    return results.filter((_, i) => ok[i]);
  }

  async function categoryRows(): Promise<Row[]> {
    const order = 'ORDER BY COALESCE(c.sort_order, 9999) ASC, c.title_is ASC';
    const base = `SELECT c.*, p.slug AS parent_slug FROM categories c LEFT JOIN categories p ON p.id = c.parent_id`;
    const { results } = preview
      ? await db.prepare(`${base} WHERE c.archived = 0 AND c.visible = 1 AND c.legal_restriction IS NULL ${order}`).all<Row>()
      : await db
          .prepare(`SELECT c.*, p.slug AS parent_slug FROM public_categories c LEFT JOIN categories p ON p.id = c.parent_id ${order}`)
          .all<Row>();
    return results;
  }

  async function targets(products?: Row[], categories?: Row[]): Promise<Targets> {
    const [prods, cats] = await Promise.all([products ?? publicProductRows(), categories ?? categoryRows()]);
    return {
      products: new Map(prods.map((r) => [String(r.id), String(r.slug)])),
      categories: new Map(cats.map((r) => [String(r.id), String(r.slug)])),
    };
  }

  const seoRows = async (entityType: string): Promise<Map<string, Row>> => {
    const { results } = await db.prepare(`SELECT * FROM seo WHERE entity_type = ?`).bind(entityType).all<Row>();
    return new Map(results.map((r) => [String(r.entity_id), r]));
  };

  function mapSeo(row: Row | undefined, media: Media, locale: Locale): Seo {
    const out: Seo = {};
    if (!row) return out;
    const title = optStr(lv(row, 'title', locale));
    const description = optStr(lv(row, 'description', locale));
    if (title) out.title = title;
    if (description) out.description = description;
    if (row.no_index === 1) out.noIndex = true;
    const og = media.slot(row, 'og', locale);
    if (og) out.ogImage = og;
    return out;
  }

  /** LinkRef (JSON) / link columns → the projected link shape, resolving only public targets. */
  function rawLink(kind: unknown, route: unknown, productId: unknown, categoryId: unknown, t: Targets): RawLink | null {
    if (kind !== 'route' && kind !== 'product' && kind !== 'category') return null;
    return {
      kind,
      route: typeof route === 'string' ? route : undefined,
      productSlug: typeof productId === 'string' ? t.products.get(productId) : undefined,
      categorySlug: typeof categoryId === 'string' ? t.categories.get(categoryId) : undefined,
    };
  }
  const rawLinkOfRef = (v: unknown, t: Targets): RawLink | null => (isObj(v) ? rawLink(v.kind, v.route, v.productId, v.categoryId, t) : null);
  const rawLinkOfRow = (r: Row, prefix: string, t: Targets): RawLink | null => rawLink(s(r, `${prefix}kind`), s(r, `${prefix}route`), s(r, `${prefix}product_id`), s(r, `${prefix}category_id`), t);
  const rawCta = (v: unknown, t: Targets, locale: Locale): RawCta | null =>
    isObj(v) ? { label: lj(v.label, locale), link: rawLinkOfRef(v.link, t), variant: typeof v.variant === 'string' ? v.variant : undefined } : null;
  const cta = (v: unknown, t: Targets, locale: Locale): Cta | undefined => mapCta(rawCta(v, t, locale));

  /* ---------------------------------------------------------------- site settings */

  async function siteSettings(locale: Locale): Promise<SiteSettings> {
    const { results } = await db.prepare(`SELECT key, value FROM settings WHERE status = 'published' AND key IN ('siteSettings', 'contactInfo')`).all<Row>();
    const byKey = new Map(results.map((r) => [String(r.key), parseObj(r.value)]));
    const site = byKey.get('siteSettings');
    if (!site) throw missing('siteSettings');
    const seo = (await seoRows('settings')).get('siteSettings');
    const media = await Media.load(db, seo ? mediaIds([seo], ['og']) : []);
    const c = byKey.get('contactInfo');
    const contact: RawContact | undefined = c && {
      verified: c.verified === true,
      companyName: c.companyName as string | undefined,
      registrationId: c.registrationId as string | undefined,
      email: c.email as string | undefined,
      salesEmail: c.salesEmail as string | undefined,
      ordersEmail: c.ordersEmail as string | undefined,
      supportEmail: c.supportEmail as string | undefined,
      noreplyEmail: c.noreplyEmail as string | undefined,
      phone: c.phone as string | undefined,
      phoneE164: c.phoneE164 as string | undefined,
      whatsappNumber: c.whatsappNumber as string | undefined,
      whatsappEnabled: typeof c.whatsappEnabled === 'boolean' ? c.whatsappEnabled : undefined,
      addressLines: Array.isArray(c.addressLines) ? (c.addressLines as string[]) : undefined,
      openingHours: Array.isArray(c.openingHours) ? c.openingHours.filter(isObj).map((h) => ({ label: lj(h.label, locale), value: lj(h.value, locale) })) : undefined,
      social: Array.isArray(c.social) ? (c.social.filter(isObj) as { network?: string; url?: string }[]) : undefined,
    };
    return {
      siteName: str(lj(site.siteName, locale)),
      tagline: str(lj(site.tagline, locale)),
      description: str(lj(site.description, locale)),
      isDemoContent: false,
      contact: mapContactInfo(contact),
      seo: mapSeo(seo, media, locale),
    };
  }

  /* ---------------------------------------------------------------- navigation */

  async function navigation(locale: Locale): Promise<Navigation> {
    const [items, footerSetting, t] = await Promise.all([
      db.prepare(`SELECT * FROM navigation_items WHERE visible = 1 ORDER BY menu ASC, position ASC`).all<Row>(),
      db.prepare(`SELECT value FROM settings WHERE key = 'footer' AND status = 'published'`).first<Row>(),
      targets(),
    ]);
    const rows = items.results;
    const mainTop = rows.filter((r) => r.menu === 'main' && r.parent_id === null);
    if (mainTop.length === 0) throw missing('navigation');
    const children = (id: string) => rows.filter((r) => r.parent_id === id);
    const nav = (r: Row): RawNavItem => ({ label: lv(r, 'label', locale), link: rawLinkOfRow(r, 'link_', t) });
    const main: RawNavItem[] = mainTop.map((r) => ({ ...nav(r), categoryMenu: r.category_menu === 1, children: children(String(r.id)).map(nav) }));
    const footer = rows
      .filter((r) => r.menu === 'footer' && r.parent_id === null)
      .map((col) => ({ title: str(lv(col, 'label', locale)), links: mapNavItems(children(String(col.id)).map(nav)) }))
      .filter((c) => c.title && c.links.length > 0);
    return {
      main: mapNavItems(main),
      footer,
      footerNote: str(lj(parseObj(footerSetting?.value)?.note, locale)),
    };
  }

  /* ---------------------------------------------------------------- categories */

  function mapCategory(r: Row, media: Media, seo: Map<string, Row>, locale: Locale): Category | null {
    const slug = optStr(s(r, 'slug'));
    const title = optStr(lv(r, 'title', locale));
    if (!slug || !title) return null;
    const heroImage = media.slot(r, 'hero', locale, title);
    const heroMobileImage = media.slot(r, 'hero_mobile', locale, title);
    const parentSlug = optStr(s(r, 'parent_slug'));
    return {
      id: String(r.id),
      slug,
      title,
      description: str(lv(r, 'description', locale)),
      image: media.slot(r, 'image', locale, title) ?? { alt: title },
      ...(heroImage ? { heroImage } : {}),
      ...(heroMobileImage ? { heroMobileImage } : {}),
      featured: r.featured === 1,
      order: n(r, 'sort_order') ?? 9999,
      ...(parentSlug ? { parentSlug } : {}),
      ...(r.show_in_menu === 0 ? { showInMenu: false } : {}),
      seo: mapSeo(seo.get(String(r.id)), media, locale),
    };
  }

  async function categories(locale: Locale): Promise<Category[]> {
    const rows = await categoryRows();
    const seo = await seoRows('category');
    const media = await Media.load(db, [...mediaIds(rows, ['image', 'hero', 'hero_mobile']), ...mediaIds([...seo.values()], ['og'])]);
    return rows.map((r) => mapCategory(r, media, seo, locale)).filter((c): c is Category => c !== null);
  }

  /* ---------------------------------------------------------------- products */

  interface Gallery {
    product_id: string;
    position: number;
    media_id: string;
    alt_is: string | null;
    alt_en: string | null;
    hotspot: string | null;
    crop: string | null;
    storage: string;
    media_key: string;
    width: number | null;
    height: number | null;
    lqip: string | null;
  }
  interface Membership {
    product_id: string;
    category_id: string;
    category_slug: string;
    position: number;
    is_primary: number;
  }

  /** ` AND <column> IN (…)` for the given product ids, or nothing for all products. */
  const ofProducts = (column: string, ids?: readonly string[]) => (ids ? ` AND ${column} IN (${ids.map(() => '?').join(',') || 'NULL'})` : '');

  function memberships(ids?: readonly string[]) {
    return (
      preview
        ? db.prepare(
            `SELECT pc.product_id, pc.category_id, c.slug AS category_slug, pc.position, pc.is_primary
             FROM product_categories pc JOIN categories c ON c.id = pc.category_id
             WHERE c.archived = 0 AND c.legal_restriction IS NULL${ofProducts('pc.product_id', ids)} ORDER BY pc.product_id, pc.position`,
          )
        : db.prepare(
            `SELECT product_id, category_id, category_slug, position, is_primary FROM public_product_categories WHERE 1${ofProducts('product_id', ids)} ORDER BY product_id, position`,
          )
    )
      .bind(...(ids ?? []))
      .all<Membership>();
  }

  /**
   * Slug and category slugs of every public product, in catalog order: the same products and order
   * as `products(locale)` without mapping their content (related-product lookups, product pages).
   */
  async function productIndex(locale: Locale): Promise<ProductIndexEntry[]> {
    const [rows, { results }] = await Promise.all([publicProductRows(), memberships()]);
    const cats = new Map<string, string[]>();
    for (const m of results) if (optStr(m.category_slug)) (cats.get(m.product_id) ?? cats.set(m.product_id, []).get(m.product_id)!).push(m.category_slug);
    return rows.flatMap((r) => {
      const slug = optStr(s(r, 'slug'));
      return slug && optStr(lv(r, 'title', locale)) && n(r, 'price') !== null ? [{ slug, categorySlugs: cats.get(String(r.id)) ?? [] }] : [];
    });
  }

  /** Public products, or only those with the given slugs (one product page maps one product, not all). */
  async function products(locale: Locale, only?: readonly string[]): Promise<Product[]> {
    // A preview draft may rename the product, so the preview matches the slug after the draft is applied.
    const rows = await publicProductRows(preview ? undefined : only);
    const ids = new Set(rows.map((r) => String(r.id)));
    const some = only && !preview ? [...ids] : undefined;
    const [memberOf, galleries, seo] = await Promise.all([
      memberships(some),
      (preview
        ? db.prepare(
            `SELECT pm.product_id, pm.position, pm.media_id, pm.alt_is, pm.alt_en, pm.hotspot, pm.crop, m.storage, m.key AS media_key, m.width, m.height, m.lqip
             FROM product_media pm JOIN media m ON m.id = pm.media_id
             WHERE m.storage <> 'private' AND m.deleted_at IS NULL${ofProducts('pm.product_id', some)} ORDER BY pm.product_id, pm.position`,
          )
        : db.prepare(
            `SELECT product_id, position, media_id, alt_is, alt_en, hotspot, crop, storage, media_key, width, height, lqip FROM public_product_media WHERE 1${ofProducts('product_id', some)} ORDER BY product_id, position`,
          )
      )
        .bind(...(some ?? []))
        .all<Gallery>(),
      seoRows('product'),
    ]);

    const cats = new Map<string, Membership[]>();
    for (const m of memberOf.results) if (ids.has(m.product_id)) (cats.get(m.product_id) ?? cats.set(m.product_id, []).get(m.product_id)!).push(m);
    const gal = new Map<string, Gallery[]>();
    for (const g of galleries.results) if (ids.has(g.product_id)) (gal.get(g.product_id) ?? gal.set(g.product_id, []).get(g.product_id)!).push(g);
    const media = await Media.load(db, mediaIds([...seo.values()], ['og']));

    let drafts = new Map<string, Json>();
    if (preview) drafts = await cmsDrafts('product');
    const out: Product[] = [];
    for (const base of rows) {
      const id = String(base.id);
      let row: Row = base;
      let memberOf = cats.get(id) ?? [];
      let gallery: ({ row: Gallery } | { image: ImageAsset })[] = (gal.get(id) ?? []).map((g) => ({ row: g }));
      const draft = drafts.get(id);
      if (draft) ({ row, memberOf, gallery } = await applyProductDraft(draft, base, memberOf, gallery, locale));
      const product = mapProduct(row, memberOf, gallery, mapSeo(seo.get(id), media, locale), media, locale);
      if (product) out.push(draft ? { ...product, previewUnapproved: true } : product);
    }
    return preview && only ? out.filter((p) => only.includes(p.slug)) : out;
  }

  function mapProduct(
    r: Row,
    memberOf: Membership[],
    gallery: ({ row: Gallery } | { image: ImageAsset })[],
    seo: Seo,
    media: Media,
    locale: Locale,
  ): Product | null {
    const slug = optStr(s(r, 'slug'));
    const title = optStr(lv(r, 'title', locale));
    const rawPrice = n(r, 'price');
    if (!slug || !title || rawPrice === null) return null;
    const price = Math.round(rawPrice);
    const slugs = memberOf.map((m) => m.category_slug).filter((x) => Boolean(optStr(x)));
    const product: Product = {
      id: String(r.id),
      slug,
      title,
      shortDescription: str(lv(r, 'short_description', locale)),
      description: splitParagraphs(lv(r, 'description', locale)),
      price,
      availability: normalizeAvailability(r.availability),
      categorySlugs: slugs,
      images: gallery
        .map((g) => ('image' in g ? g.image : media.fromGallery(g.row as unknown as Row, locale, title)))
        .filter((img): img is ImageAsset => Boolean(img)),
      featured: r.featured === 1,
      isNew: r.is_new === 1,
      publishedAt: str(s(r, 'published_at')),
      isDemo: false,
      seo,
    };
    const salePrice = normalizeSalePrice(price, n(r, 'sale_price'));
    if (salePrice !== undefined) product.salePrice = salePrice;
    const onSale = flag(r, 'on_sale');
    if (onSale !== null) product.onSale = onSale;
    if (optStr(s(r, 'sale_start'))) product.saleStart = str(s(r, 'sale_start'));
    if (optStr(s(r, 'sale_end'))) product.saleEnd = str(s(r, 'sale_end'));
    // Identifiers and merchant listing eligibility (CMS migration 0010; absent columns read as unset).
    for (const k of ['sku', 'gtin', 'mpn', 'brand'] as const) {
      const v = optStr(s(r, k));
      if (v) product[k] = v.trim();
    }
    const listing = s(r, 'merchant_listing');
    product.merchantListing = listing === 'eligible' || listing === 'adult' || listing === 'excluded' ? listing : 'review';
    const primary = memberOf.find((m) => m.is_primary === 1)?.category_slug;
    if (primary && product.categorySlugs.includes(primary)) product.primaryCategorySlug = primary;
    const details = parseArr(r.details)
      .filter(isObj)
      .map((d) => ({ label: str(lj(d.label, locale)), value: str(lj(d.value, locale)) }))
      .filter((d) => optStr(d.label) && optStr(d.value));
    if (details.length) product.details = details;
    if (preview && r.approval_status !== 'approved') product.previewUnapproved = true;
    return product;
  }

  /** CMS drafts (`content_drafts.origin = 'cms'`): only read for the signed preview. */
  async function cmsDrafts(entityType: string): Promise<Map<string, Json>> {
    const { results } = await db.prepare(`SELECT entity_id, data FROM content_drafts WHERE entity_type = ? AND origin = 'cms'`).bind(entityType).all<Row>();
    const out = new Map<string, Json>();
    for (const r of results) {
      const d = parseObj(r.data);
      if (d) out.set(String(r.entity_id), d);
    }
    return out;
  }

  /** The next version of a product (`ProductDraftData` in the CMS contract) laid over the stored one. */
  async function applyProductDraft(
    draft: Json,
    base: Row,
    memberOf: Membership[],
    gallery: ({ row: Gallery } | { image: ImageAsset })[],
    locale: Locale,
  ) {
    let row: Row = base;
    if (isObj(draft.row)) {
      const locked = /^(id|sanity_id|source|approval_|substantive_hash|legal_restriction|created_at)/;
      row = { ...base, ...Object.fromEntries(Object.entries(draft.row).filter(([k]) => !locked.test(k))) };
    }
    if (Array.isArray(draft.categories)) {
      const { results } = await db.prepare(`SELECT id, slug FROM categories WHERE archived = 0 AND legal_restriction IS NULL`).all<{ id: string; slug: string }>();
      const slugOf = new Map(results.map((c) => [c.id, c.slug]));
      memberOf = draft.categories
        .filter(isObj)
        .flatMap((c) => (typeof c.categoryId === 'string' && slugOf.has(c.categoryId) ? [{ product_id: String(base.id), category_id: c.categoryId, category_slug: slugOf.get(c.categoryId) as string, position: Number(c.position ?? 0), is_primary: c.isPrimary === true ? 1 : 0 }] : []))
        .sort((a, b) => a.position - b.position);
    }
    if (Array.isArray(draft.media)) {
      const items = draft.media.filter(isObj).sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0));
      const m = await Media.load(db, items.flatMap((i) => (typeof i.mediaId === 'string' ? [i.mediaId] : [])));
      const title = lv(row, 'title', locale) ?? '';
      gallery = items.flatMap((i) => {
        const image = m.ref(i, locale, title);
        return image ? [{ image }] : [];
      });
    }
    return { row, memberOf, gallery };
  }

  /* ---------------------------------------------------------------- pages */

  function mapPageSection(r: Row, media: Media, t: Targets, locale: Locale): PageSection | null {
    if (r.visible === 0) return null;
    const type = PAGE_SECTION_TYPES.find((x) => x.value === r.type)?.value;
    if (!type) return null;
    const data = parseObj(r.data) ?? {};
    const image = media.slot(r, 'image', locale);
    const bodyText = lv(r, 'body', locale);
    const section: PageSection = { key: String(r.key), type };
    const set = <K extends keyof PageSection>(k: K, v: PageSection[K] | undefined | null | '') => {
      if (v !== undefined && v !== null && v !== '') section[k] = v as PageSection[K];
    };
    set('eyebrow', optStr(lv(r, 'eyebrow', locale)));
    set('title', optStr(lv(r, 'title', locale)));
    set('image', image);
    set('mobileImage', media.slot(r, 'mobile', locale));
    set('cta', cta(data.cta, t, locale));
    set('note', optStr(lj(data.note, locale)));
    const body = splitParagraphs(bodyText);
    if (body.length) section.body = body;
    if (data.mediaSide === 'left' || data.mediaSide === 'right') section.mediaSide = data.mediaSide;
    if (data.decoration === 'route') section.decoration = 'route';
    switch (type) {
      case 'imageFeature':
      case 'imageBand':
        if (!image) return null;
        break;
      case 'infoCards': {
        const cards = (Array.isArray(data.cards) ? data.cards.filter(isObj) : []).flatMap((c) => {
          const title = optStr(lj(c.title, locale));
          const text = optStr(lj(c.text, locale));
          if (!title || !text) return [];
          const highlight = optStr(lj(c.highlight, locale));
          const cardImage = media.ref(c.image, locale);
          return [
            {
              key: String(c.key ?? ''),
              icon: pickPreset(INFO_CARD_ICONS, c.icon) ?? ('package' as const),
              title,
              text,
              ...(highlight ? { highlight } : {}),
              ...(cardImage ? { image: cardImage } : {}),
            },
          ];
        });
        if (!cards.length) return null;
        section.cards = cards;
        break;
      }
      case 'animatedMedia': {
        const poster = media.ref(data.poster, locale);
        if (!poster) return null;
        const video = isObj(data.video) ? media.url(data.video.fileMediaId) : undefined;
        // Without a video file the poster still renders as a still image.
        section.media = { src: video ?? '', poster, width: poster.width, height: poster.height };
        break;
      }
      case 'gallery': {
        const images = (Array.isArray(data.images) ? data.images : []).map((i) => media.ref(i, locale)).filter((i): i is ImageAsset => Boolean(i));
        if (images.length < 2) return null;
        section.images = images;
        break;
      }
    }
    return section;
  }

  async function page(locale: Locale, key: PageKey): Promise<Page | null> {
    const row = await db
      .prepare(`SELECT * FROM pages WHERE key = ? AND archived = 0 ${livePage(preview)}`)
      .bind(key)
      .first<Row>();
    if (!row) return null;
    const [sections, seo, t] = await Promise.all([
      db.prepare(`SELECT * FROM page_sections WHERE page_id = ? ORDER BY position ASC`).bind(row.id).all<Row>(),
      seoRows('page'),
      targets(),
    ]);
    const isLegal = row.is_legal === 1;
    const media = await Media.load(db, [...mediaIds([row, ...sections.results, ...(seo.has(String(row.id)) ? [seo.get(String(row.id)) as Row] : [])], ['hero', 'hero_mobile', 'image', 'mobile', 'og'], ['data'])]);
    const bodyIs = parseArr(row.body_is) as RawPortableBlock[];
    const bodyEn = parseArr(row.body_en) as RawPortableBlock[];
    const heroImage = row.hero_visible === 0 ? undefined : media.slot(row, 'hero', locale);
    const hero: PageHero | undefined = heroImage ? { image: heroImage, ...(media.slot(row, 'hero_mobile', locale) ? { mobileImage: media.slot(row, 'hero_mobile', locale) } : {}) } : undefined;
    const approved = !isLegal || (await passesD1ApprovalGate('page', row as unknown as ApprovalColumns, gate));
    return {
      key: key,
      title: str(lv(row, 'title', locale)),
      intro: str(lv(row, 'intro', locale)),
      body: mapPortableText(locale === 'en' && bodyEn.length > 0 ? bodyEn : bodyIs),
      // Legal pages are "approved" only when the status AND the server-verified signature agree.
      status: isLegal && !approved ? 'draft' : resolvePageStatus({ isLegal, status: s(row, 'page_status'), approvedBy: s(row, 'legal_approved_by'), approvedAt: s(row, 'legal_approved_at') }),
      isLegal,
      updatedAt: str(s(row, 'updated_at')),
      seo: mapSeo(seo.get(String(row.id)), media, locale),
      // Legal pages never get imagery: their approved content is text only.
      hero: isLegal ? undefined : hero,
      sections: isLegal ? [] : sections.results.map((r) => mapPageSection(r, media, t, locale)).filter((x): x is PageSection => x !== null),
    };
  }

  /* ---------------------------------------------------------------- home */

  async function home(locale: Locale): Promise<HomePage> {
    const pageRow = await db.prepare(`SELECT * FROM pages WHERE key = 'home' AND archived = 0 ${livePage(preview)}`).first<Row>();
    if (!pageRow) throw missing('homePage');
    const pid = pageRow.id;
    const [slides, sections, tiles, picks, seo, prodRows, catRows] = await Promise.all([
      db.prepare(`SELECT * FROM hero_slides WHERE page_id = ? AND visible = 1 ORDER BY position ASC`).bind(pid).all<Row>(),
      db.prepare(`SELECT * FROM page_sections WHERE page_id = ? ORDER BY position ASC`).bind(pid).all<Row>(),
      db.prepare(`SELECT t.* FROM bento_tiles t JOIN page_sections s ON s.id = t.section_id WHERE s.page_id = ? ORDER BY t.position ASC`).bind(pid).all<Row>(),
      db.prepare(`SELECT sp.section_id, sp.product_id FROM section_products sp JOIN page_sections s ON s.id = sp.section_id WHERE s.page_id = ? ORDER BY sp.position ASC`).bind(pid).all<Row>(),
      seoRows('page'),
      publicProductRows(),
      categoryRows(),
    ]);
    const t = await targets(prodRows, catRows);
    const settings = parseObj(pageRow.hero_settings) ?? {};
    const shotIds = tiles.results.map((r) => s(r, 'product_id')).filter((x): x is string => x !== null && t.products.has(x));
    const shots = new Map<string, Row>();
    if (shotIds.length) {
      const { results } = await db
        .prepare(
          `SELECT product_id, position, media_id, alt_is, alt_en, hotspot, crop, storage, media_key, width, height, lqip FROM public_product_media
           WHERE position = 0 AND product_id IN (SELECT value FROM json_each(?))`,
        )
        .bind(JSON.stringify(shotIds))
        .all<Row>();
      for (const r of results) shots.set(String(r.product_id), r);
    }
    const pageSeo = seo.get(String(pid));
    const media = await Media.load(db, [
      ...mediaIds([...slides.results, ...sections.results, ...tiles.results, ...(pageSeo ? [pageSeo] : [])], ['image', 'mobile', 'foreground', 'product_cutout', 'og'], ['layers']),
      ...(isObj(settings.video) ? mediaIds([{ v: JSON.stringify(settings.video) }], [], ['v']) : []),
    ]);

    const heroLayers = (raw: unknown, sceneKey: string): HeroLayer[] =>
      (Array.isArray(raw) ? raw.filter(isObj) : [])
        .map((l, i): HeroLayer | null => {
          const image = media.ref(l.image, locale);
          const art = pickPreset(HERO_ART_OPTIONS, l.art);
          if (!image && !art) return null;
          const layer: HeroLayer = {
            key: typeof l.key === 'string' ? l.key : `${sceneKey}-${i}`,
            slot: presetOr(HERO_LAYER_SLOTS, l.slot),
            depth: presetOr(LAYER_DEPTHS, l.depth),
            size: presetOr(LAYER_SIZES, l.size),
          };
          if (image) layer.image = image;
          if (art) layer.art = art;
          if (l.hideOnMobile === true) layer.hideOnMobile = true;
          return layer;
        })
        .filter((l): l is HeroLayer => l !== null);

    const scenes: HeroScene[] = [];
    for (const r of slides.results) {
      const headline = optStr(lv(r, 'headline', locale));
      if (!headline) continue;
      const scene: HeroScene = {
        key: String(r.key),
        headline,
        description: str(lv(r, 'description', locale)),
        layers: heroLayers(parse(r.layers), String(r.key)),
        lighting: normalizeLighting(s(r, 'lighting')),
      };
      const eyebrow = optStr(lv(r, 'eyebrow', locale));
      const primary = cta(parse(r.primary_cta), t, locale);
      const secondary = cta(parse(r.secondary_cta), t, locale);
      const image = media.slot(r, 'image', locale);
      const mobileImage = media.slot(r, 'mobile', locale);
      if (eyebrow) scene.eyebrow = eyebrow;
      if (primary) scene.primaryCta = primary;
      if (secondary) scene.secondaryCta = secondary;
      if (image) scene.image = image;
      if (mobileImage) scene.mobileImage = mobileImage;
      scenes.push(scene);
    }
    // No usable scene = no hero = missing home page (same rule as the Sanity provider).
    if (scenes.length === 0) throw missing('homePage');
    const hero: Hero = { scenes, motion: mapHeroMotion(isObj(settings.motion) ? settings.motion : undefined), visual: normalizeHeroVisual(settings) };
    if (isObj(settings.video)) {
      const src = optStr(media.url(settings.video.fileMediaId) ?? null);
      if (src) {
        const poster = media.ref(settings.video.poster, locale);
        hero.video = poster ? { src, poster } : { src };
      }
    }

    const productSlugsOf = (sectionId: string): string[] =>
      picks.results.filter((p) => p.section_id === sectionId).map((p) => t.products.get(String(p.product_id))).filter((x): x is string => typeof x === 'string' && x.length > 0);

    const mapTile = (r: Row): BentoTile | null => {
      if (r.visible === 0) return null;
      const title = optStr(lv(r, 'title', locale));
      if (!title) return null;
      const tile: BentoTile = {
        key: String(r.key),
        title,
        size: presetOr(BENTO_TILE_SIZES, r.size),
        motion: presetOr(TILE_MOTIONS, r.motion),
        lighting: normalizeLighting(s(r, 'lighting')),
        overlay: normalizeOverlay(r.overlay),
        textPlacement: normalizeTextPlacement(r.text_placement),
        aspect: normalizeAspect(r.aspect),
      };
      const mobileImage = media.slot(r, 'mobile', locale);
      const foreground = media.slot(r, 'foreground', locale);
      if (mobileImage) tile.mobileImage = mobileImage;
      if (foreground) tile.foreground = foreground;
      // The product layer exists only while the product is publicly visible.
      const productId = s(r, 'product_id');
      if (productId && t.products.has(productId)) {
        const cutout = media.slot(r, 'product_cutout', locale);
        const shot = shots.get(productId);
        const productImage = cutout ?? (shot ? media.fromGallery(shot, locale, '') : undefined);
        if (productImage) {
          const position = normalizeProductPosition(r.product_position);
          tile.product = {
            image: productImage,
            frame: normalizeProductFrame(cutout ? 'cutout' : 'plate'),
            position,
            mobilePosition: normalizeProductMobilePosition(r.product_mobile_position ?? position),
            scale: normalizeProductScale(r.product_scale),
          };
        }
      }
      if (r.animation_intensity) tile.intensity = normalizeIntensity(r.animation_intensity);
      const eyebrow = optStr(lv(r, 'eyebrow', locale));
      const description = optStr(lv(r, 'description', locale));
      const image = media.slot(r, 'image', locale);
      const art = pickPreset(HERO_ART_OPTIONS, r.art);
      const href = mapInternalHref(rawLinkOfRow(r, 'link_', t));
      if (eyebrow) tile.eyebrow = eyebrow;
      if (description) tile.description = description;
      if (image) tile.image = image;
      if (art) tile.art = art;
      if (href) tile.href = href;
      return tile;
    };

    const homeSections: HomeSection[] = [];
    for (const r of sections.results) {
      const type = s(r, 'type');
      if (!type || !HOME_SECTION_VALUES.includes(type)) continue;
      const data = parseObj(r.data) ?? {};
      const section: HomeSection = { key: String(r.key), type: type as HomeSectionType, visible: r.visible !== 0, title: str(lv(r, 'title', locale)) };
      const eyebrow = optStr(lv(r, 'eyebrow', locale));
      const intro = optStr(lv(r, 'intro', locale));
      const body = splitParagraphs(lv(r, 'body', locale));
      const sectionCta = cta(data.cta, t, locale);
      if (eyebrow) section.eyebrow = eyebrow;
      if (intro) section.intro = intro;
      if (body.length) section.body = body;
      if (sectionCta) section.cta = sectionCta;
      const limit = n(r, 'item_limit');
      if (limit !== null && limit > 0) section.limit = Math.floor(limit);
      const slugs = productSlugsOf(String(r.id));
      if (slugs.length) section.productSlugs = slugs;
      section.layout = resolveSectionLayout(section.type, s(r, 'layout'));
      if (s(r, 'lighting')) section.lighting = normalizeLighting(s(r, 'lighting'));
      const image = media.slot(r, 'image', locale);
      if (image) section.image = image;
      const mobileImage = media.slot(r, 'mobile', locale);
      if (mobileImage) section.mobileImage = mobileImage;
      const art = pickPreset(HERO_ART_OPTIONS, r.art);
      if (art) section.art = art;
      section.visual = normalizeSectionVisual({ visualPreset: r.visual_preset, animationIntensity: r.animation_intensity, backgroundTreatment: r.background_treatment });
      if (section.type === 'bento') {
        const sectionTiles = tiles.results.filter((x) => x.section_id === r.id).map(mapTile).filter((x): x is BentoTile => x !== null);
        // A bento section without any usable tile renders nothing: drop it.
        if (sectionTiles.length === 0) continue;
        section.tiles = sectionTiles;
      }
      homeSections.push(section);
    }
    return { hero, sections: homeSections, seo: mapSeo(pageSeo, media, locale) };
  }

  /* ---------------------------------------------------------------- FAQ, announcements */

  async function faqs(locale: Locale): Promise<FaqItem[]> {
    const { results } = await db.prepare(`SELECT * FROM faq_items WHERE status = 'published' ORDER BY COALESCE(sort_order, 9999) ASC, created_at ASC`).all<Row>();
    return results
      .filter((r) => optStr(lv(r, 'question', locale)) && optStr(lv(r, 'answer', locale)))
      .map((r, i) => ({
        id: String(r.id),
        question: str(lv(r, 'question', locale)),
        answer: str(lv(r, 'answer', locale)),
        group: str(lv(r, 'group', locale)),
        order: n(r, 'sort_order') ?? i,
      }));
  }

  /** All published announcements; the active window is evaluated by the caller at render time. */
  async function announcements(locale: Locale): Promise<Announcement[]> {
    const { results } = await db.prepare(`SELECT * FROM announcements WHERE status = 'published' ORDER BY COALESCE(starts_at, created_at) DESC`).all<Row>();
    const t = await targets();
    const out: Announcement[] = [];
    for (const r of results) {
      const title = optStr(lv(r, 'title', locale));
      if (!title) continue;
      const a: Announcement = { id: String(r.id), title, body: str(lv(r, 'body', locale)) };
      const c = cta(parse(r.cta), t, locale);
      if (c) a.cta = c;
      if (optStr(s(r, 'starts_at'))) a.startsAt = str(s(r, 'starts_at'));
      if (optStr(s(r, 'ends_at'))) a.endsAt = str(s(r, 'ends_at'));
      out.push(a);
    }
    return out;
  }

  /* ---------------------------------------------------------------- merchant policy */

  async function merchantPolicy(): Promise<MerchantPolicy | null> {
    const row = await db.prepare(`SELECT value FROM settings WHERE key = 'merchantPolicy' AND status = 'published'`).first<Row>();
    return row ? parseMerchantPolicy(parseObj(row.value)) : null;
  }

  return { siteSettings, navigation, home, categories, products, productIndex, page, faqs, announcements, merchantPolicy };
}

export type D1Reader = ReturnType<typeof createD1Reader>;

/** Announcements active at `now` (evaluated per request, never frozen inside a cache). */
export const activeAnnouncements = (all: Announcement[], now: Date = new Date()): Announcement[] => all.filter((a) => isAnnouncementActive(a, now));

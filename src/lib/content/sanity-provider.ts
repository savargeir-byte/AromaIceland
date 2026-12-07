import 'server-only';
import type { QueryParams } from 'next-sanity';
import { draftMode } from 'next/headers';
import { getSanityClient, getSanityPreviewClient } from '@/sanity/client';
import { isProduction, serverEnv } from '@/lib/env';
import { verifyApproval, type ApprovableType, type ApprovalRecord } from '@/lib/approval/approval';
import { toImageAsset, type SanityImageResult } from '@/sanity/image';
import { HOME_SECTION_TYPES, STATIC_ROUTE_VALUES, type StaticPathname } from '@/sanity/schemaTypes/constants';
import type {
  Announcement,
  Availability,
  Category,
  ContactInfo,
  ContentProvider,
  Cta,
  FaqItem,
  FooterColumn,
  HomePage,
  HomeSection,
  HomeSectionType,
  ImageAsset,
  InternalHref,
  Locale,
  NavItem,
  Navigation,
  Page,
  PageKey,
  PortableBlock,
  Product,
  Seo,
  SiteSettings,
} from './types';

/* -------------------------------------------------------------------------- */
/* GROQ fragments                                                             */
/* -------------------------------------------------------------------------- */

/** Resolve a localized field for `$locale`, falling back to Icelandic. */
export const loc = (field: string) => `coalesce(${field}[$locale], ${field}.is)`;

export const IMAGE_PROJECTION = `{
  "alt": ${loc('alt')},
  hotspot{ x, y },
  crop{ top, bottom, left, right },
  asset->{ _id, url, metadata{ lqip, dimensions{ width, height } } }
}`;

export const LINK_PROJECTION = `{
  kind,
  route,
  "productSlug": select(product->approvalStatus == "approved" => product->slug.current),
  "categorySlug": category->slug.current
}`;

export const CTA_PROJECTION = `{ "label": ${loc('label')}, "link": link${LINK_PROJECTION}, variant }`;

export const SEO_PROJECTION = `{
  "title": ${loc('title')},
  "description": ${loc('description')},
  noIndex,
  "ogImage": ogImage${IMAGE_PROJECTION}
}`;

const NAV_CHILD_PROJECTION = `{ "label": ${loc('label')}, "link": link${LINK_PROJECTION} }`;

/** Only products an administrator has approved are ever visible on the site. */
export const APPROVED_PRODUCT_FILTER = `_type == "product" && approvalStatus == "approved" && defined(slug.current)`;

/**
 * Raw (unresolved, all-locale) substantive fields + the signed approval record,
 * so the server can verify approvals against the CURRENT content.
 * Must mirror SUBSTANTIVE_FIELDS in src/lib/approval/approval.ts.
 */
export const APPROVAL_PROJECTION = (type: ApprovableType) =>
  type === 'product'
    ? `"approval": approval{contentHash, approvedBy, approvedAt, signature},
  "approvalSource": { title, slug, shortDescription, description, categories, details, price, salePrice, images, seo }`
    : `"approval": approval{contentHash, approvedBy, approvedAt, signature},
  "approvalSource": { key, title, intro, body, isLegal, seo }`;

const PRODUCT_PROJECTION = `{
  _id,
  "slug": slug.current,
  "title": ${loc('title')},
  "shortDescription": ${loc('shortDescription')},
  "description": ${loc('description')},
  price,
  salePrice,
  availability,
  "categorySlugs": categories[]->slug.current,
  "images": images[]${IMAGE_PROJECTION},
  "details": details[]{ "label": ${loc('label')}, "value": ${loc('value')} },
  featured,
  isNew,
  publishedAt,
  "seo": seo${SEO_PROJECTION},
  ${APPROVAL_PROJECTION('product')}
}`;

const CATEGORY_PROJECTION = `{
  _id,
  "slug": slug.current,
  "title": ${loc('title')},
  "description": ${loc('description')},
  "image": image${IMAGE_PROJECTION},
  featured,
  order,
  "seo": seo${SEO_PROJECTION}
}`;

export const SITE_SETTINGS_QUERY = `{
  "settings": *[_id == "siteSettings"][0]{
    "siteName": ${loc('siteName')},
    "tagline": ${loc('tagline')},
    "description": ${loc('description')},
    "seo": seo${SEO_PROJECTION}
  },
  "contact": *[_id == "contactInfo"][0]{
    verified,
    companyName,
    registrationId,
    email,
    phone,
    addressLines,
    "openingHours": openingHours[]{ "label": ${loc('label')}, "value": ${loc('value')} },
    social[]{ network, url }
  }
}`;

export const NAVIGATION_QUERY = `{
  "nav": *[_id == "navigation"][0]{
    "main": main[]{
      "label": ${loc('label')},
      "link": link${LINK_PROJECTION},
      "children": children[]${NAV_CHILD_PROJECTION}
    }
  },
  "footer": *[_id == "footer"][0]{
    "columns": columns[]{ "title": ${loc('title')}, "links": links[]${NAV_CHILD_PROJECTION} },
    "note": ${loc('note')}
  }
}`;

export const HOME_PAGE_QUERY = `*[_id == "homePage"][0]{
  "hero": hero{
    "eyebrow": ${loc('eyebrow')},
    "headline": ${loc('headline')},
    "description": ${loc('description')},
    "primaryCta": primaryCta${CTA_PROJECTION},
    "secondaryCta": secondaryCta${CTA_PROJECTION},
    "image": image${IMAGE_PROJECTION},
    "mobileImage": mobileImage${IMAGE_PROJECTION}
  },
  "sections": sections[]{
    _key,
    type,
    visible,
    "eyebrow": ${loc('eyebrow')},
    "title": ${loc('title')},
    "intro": ${loc('intro')},
    "body": ${loc('body')},
    "cta": cta${CTA_PROJECTION},
    limit
  },
  "seo": seo${SEO_PROJECTION}
}`;

export const CATEGORIES_QUERY = `*[_type == "category" && defined(slug.current)] | order(coalesce(order, 9999) asc, title.is asc)${CATEGORY_PROJECTION}`;
export const CATEGORY_QUERY = `*[_type == "category" && slug.current == $slug][0]${CATEGORY_PROJECTION}`;
export const PRODUCTS_QUERY = `*[${APPROVED_PRODUCT_FILTER}] | order(publishedAt desc)${PRODUCT_PROJECTION}`;
export const PRODUCT_QUERY = `*[${APPROVED_PRODUCT_FILTER} && slug.current == $slug][0]${PRODUCT_PROJECTION}`;

export const PAGE_QUERY = `*[_type == "page" && key == $key] | order(_updatedAt desc)[0]{
  key,
  "title": ${loc('title')},
  "intro": ${loc('intro')},
  "body": select(count(body[$locale]) > 0 => body[$locale], body.is),
  isLegal,
  status,
  approvedBy,
  approvedAt,
  _id,
  _updatedAt,
  "seo": seo${SEO_PROJECTION},
  ${APPROVAL_PROJECTION('page')}
}`;

export const FAQS_QUERY = `*[_type == "faqItem"] | order(coalesce(order, 9999) asc, _createdAt asc){
  _id,
  "question": ${loc('question')},
  "answer": ${loc('answer')},
  "group": ${loc('group')},
  order
}`;

/**
 * All announcements; the active window (startsAt/endsAt) is evaluated in JS
 * at render time because GROQ `now()` would be frozen inside the fetch cache.
 */
export const ANNOUNCEMENTS_QUERY = `*[_type == "announcement"] | order(coalesce(startsAt, _createdAt) desc){
  _id,
  "title": ${loc('title')},
  "body": ${loc('body')},
  "cta": cta${CTA_PROJECTION},
  startsAt,
  endsAt
}`;

/* -------------------------------------------------------------------------- */
/* Raw (projected) shapes                                                      */
/* -------------------------------------------------------------------------- */

type Maybe<T> = T | null | undefined;

export interface RawLink {
  kind?: Maybe<string>;
  route?: Maybe<string>;
  productSlug?: Maybe<string>;
  categorySlug?: Maybe<string>;
}
export interface RawCta {
  label?: Maybe<string>;
  link?: Maybe<RawLink>;
  variant?: Maybe<string>;
}
export interface RawSeo {
  title?: Maybe<string>;
  description?: Maybe<string>;
  noIndex?: Maybe<boolean>;
  ogImage?: Maybe<SanityImageResult>;
}
export interface RawNavItem {
  label?: Maybe<string>;
  link?: Maybe<RawLink>;
  children?: Maybe<RawNavItem[]>;
}
export interface RawContact {
  verified?: Maybe<boolean>;
  companyName?: Maybe<string>;
  registrationId?: Maybe<string>;
  email?: Maybe<string>;
  phone?: Maybe<string>;
  addressLines?: Maybe<Maybe<string>[]>;
  openingHours?: Maybe<{ label?: Maybe<string>; value?: Maybe<string> }[]>;
  social?: Maybe<{ network?: Maybe<string>; url?: Maybe<string> }[]>;
}
export interface RawPortableSpan {
  _type?: string;
  text?: Maybe<string>;
}
export interface RawPortableBlock {
  _type?: string;
  _key?: string;
  style?: Maybe<string>;
  listItem?: Maybe<string>;
  children?: Maybe<RawPortableSpan[]>;
  tone?: Maybe<string>;
  text?: Maybe<string>;
}
export interface RawProduct {
  _id: string;
  slug?: Maybe<string>;
  title?: Maybe<string>;
  shortDescription?: Maybe<string>;
  description?: Maybe<string>;
  price?: Maybe<number>;
  salePrice?: Maybe<number>;
  availability?: Maybe<string>;
  categorySlugs?: Maybe<Maybe<string>[]>;
  images?: Maybe<Maybe<SanityImageResult>[]>;
  details?: Maybe<{ label?: Maybe<string>; value?: Maybe<string> }[]>;
  featured?: Maybe<boolean>;
  isNew?: Maybe<boolean>;
  publishedAt?: Maybe<string>;
  seo?: Maybe<RawSeo>;
  approval?: Maybe<Partial<ApprovalRecord>>;
  approvalSource?: Maybe<Record<string, unknown>>;
}
export interface RawCategory {
  _id: string;
  slug?: Maybe<string>;
  title?: Maybe<string>;
  description?: Maybe<string>;
  image?: Maybe<SanityImageResult>;
  featured?: Maybe<boolean>;
  order?: Maybe<number>;
  seo?: Maybe<RawSeo>;
}
export interface RawPage {
  key: PageKey;
  title?: Maybe<string>;
  intro?: Maybe<string>;
  body?: Maybe<RawPortableBlock[]>;
  isLegal?: Maybe<boolean>;
  status?: Maybe<string>;
  approvedBy?: Maybe<string>;
  approvedAt?: Maybe<string>;
  _id?: Maybe<string>;
  _updatedAt?: Maybe<string>;
  seo?: Maybe<RawSeo>;
  approval?: Maybe<Partial<ApprovalRecord>>;
  approvalSource?: Maybe<Record<string, unknown>>;
}
export interface RawHomeSection {
  _key: string;
  type?: Maybe<string>;
  visible?: Maybe<boolean>;
  eyebrow?: Maybe<string>;
  title?: Maybe<string>;
  intro?: Maybe<string>;
  body?: Maybe<string>;
  cta?: Maybe<RawCta>;
  limit?: Maybe<number>;
}
export interface RawAnnouncement {
  _id: string;
  title?: Maybe<string>;
  body?: Maybe<string>;
  cta?: Maybe<RawCta>;
  startsAt?: Maybe<string>;
  endsAt?: Maybe<string>;
}

/* -------------------------------------------------------------------------- */
/* Pure mapping helpers (exported for unit tests)                              */
/* -------------------------------------------------------------------------- */

const str = (v: Maybe<string>): string => (typeof v === 'string' ? v : '');
const optStr = (v: Maybe<string>): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v : undefined);

/** Map a projected Sanity `link` object to the typed InternalHref. Returns null when unresolvable. */
export function mapInternalHref(link: Maybe<RawLink>): InternalHref | null {
  if (!link) return null;
  switch (link.kind) {
    case 'route': {
      const route = link.route;
      return route && (STATIC_ROUTE_VALUES as readonly string[]).includes(route)
        ? { pathname: route as StaticPathname }
        : null;
    }
    case 'product':
      return link.productSlug ? { pathname: '/products/[slug]', params: { slug: link.productSlug } } : null;
    case 'category':
      return link.categorySlug ? { pathname: '/categories/[slug]', params: { slug: link.categorySlug } } : null;
    default:
      return null;
  }
}

export function mapCta(cta: Maybe<RawCta>): Cta | undefined {
  const label = optStr(cta?.label);
  const href = mapInternalHref(cta?.link);
  if (!label || !href) return undefined;
  const result: Cta = { label, href };
  if (cta?.variant === 'primary' || cta?.variant === 'secondary') result.variant = cta.variant;
  return result;
}

export function mapSeo(seo: Maybe<RawSeo>): Seo {
  const result: Seo = {};
  const title = optStr(seo?.title);
  const description = optStr(seo?.description);
  if (title) result.title = title;
  if (description) result.description = description;
  if (seo?.noIndex) result.noIndex = true;
  const ogImage = toImageAsset(seo?.ogImage);
  if (ogImage) result.ogImage = ogImage;
  return result;
}

/** Split plain text into paragraphs on blank lines. */
export function splitParagraphs(text: Maybe<string>): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function blockText(block: RawPortableBlock): string {
  return (block.children ?? [])
    .map((span) => str(span?.text))
    .join('')
    .trim();
}

/**
 * Convert Portable Text (headings, paragraphs, bullet lists, notices) into the
 * provider-neutral `PortableBlock[]`. Consecutive list items become one list.
 */
export function mapPortableText(blocks: Maybe<RawPortableBlock[]>): PortableBlock[] {
  const out: PortableBlock[] = [];
  for (const block of blocks ?? []) {
    if (!block) continue;
    if (block._type === 'notice') {
      const text = str(block.text).trim();
      if (text) out.push({ type: 'notice', tone: block.tone === 'warning' ? 'warning' : 'info', text });
      continue;
    }
    if (block._type !== 'block') continue;
    const text = blockText(block);
    if (!text) continue;
    if (block.listItem) {
      const last = out[out.length - 1];
      if (last?.type === 'list') last.items.push(text);
      else out.push({ type: 'list', items: [text] });
      continue;
    }
    if (block.style === 'h2' || block.style === 'h3') {
      out.push({ type: 'heading', level: block.style === 'h2' ? 2 : 3, text });
      continue;
    }
    out.push({ type: 'paragraph', text });
  }
  return out;
}

/**
 * Contact info is only ever returned when the owner has verified it.
 * Unverified documents yield `{ verified: false }` and nothing else.
 */
export function mapContactInfo(raw: Maybe<RawContact>): ContactInfo {
  if (!raw?.verified) return { verified: false };
  const info: ContactInfo = { verified: true };
  const companyName = optStr(raw.companyName);
  const registrationId = optStr(raw.registrationId);
  const email = optStr(raw.email);
  const phone = optStr(raw.phone);
  if (companyName) info.companyName = companyName;
  if (registrationId) info.registrationId = registrationId;
  if (email) info.email = email;
  if (phone) info.phone = phone;
  const addressLines = (raw.addressLines ?? []).filter((l): l is string => Boolean(optStr(l)));
  if (addressLines.length) info.addressLines = addressLines;
  const openingHours = (raw.openingHours ?? [])
    .filter((h) => optStr(h?.label) && optStr(h?.value))
    .map((h) => ({ label: str(h.label), value: str(h.value) }));
  if (openingHours.length) info.openingHours = openingHours;
  const social = (raw.social ?? [])
    .filter(
      (s): s is { network: 'instagram' | 'facebook' | 'tiktok'; url: string } =>
        (s?.network === 'instagram' || s?.network === 'facebook' || s?.network === 'tiktok') &&
        typeof s.url === 'string' &&
        s.url.startsWith('https://'),
    )
    .map((s) => ({ network: s.network, url: s.url }));
  if (social.length) info.social = social;
  return info;
}

/**
 * Non-legal pages are always "approved". Legal pages are only "approved" when
 * the status says so AND the owner + approval date are recorded.
 */
export function resolvePageStatus(raw: Pick<RawPage, 'isLegal' | 'status' | 'approvedBy' | 'approvedAt'>): 'draft' | 'approved' {
  if (!raw.isLegal) return 'approved';
  return raw.status === 'approved' && optStr(raw.approvedBy) && optStr(raw.approvedAt) ? 'approved' : 'draft';
}

/** Sale price is only kept when it is a whole number strictly lower than the price. */
export function normalizeSalePrice(price: number, salePrice: Maybe<number>): number | undefined {
  if (typeof salePrice !== 'number' || !Number.isInteger(salePrice) || salePrice < 0) return undefined;
  return salePrice < price ? salePrice : undefined;
}

const AVAILABILITY_VALUES: readonly Availability[] = ['in_stock', 'low_stock', 'out_of_stock', 'preorder'];

export function mapProduct(raw: RawProduct): Product | null {
  const slug = optStr(raw.slug);
  const title = optStr(raw.title);
  if (!slug || !title || typeof raw.price !== 'number') return null;
  const price = Math.round(raw.price);
  const product: Product = {
    id: raw._id,
    slug,
    title,
    shortDescription: str(raw.shortDescription),
    description: splitParagraphs(raw.description),
    price,
    availability: AVAILABILITY_VALUES.includes(raw.availability as Availability)
      ? (raw.availability as Availability)
      : 'out_of_stock',
    categorySlugs: (raw.categorySlugs ?? []).filter((s): s is string => Boolean(optStr(s))),
    images: (raw.images ?? [])
      .map((img) => toImageAsset(img, title))
      .filter((img): img is ImageAsset => Boolean(img)),
    featured: Boolean(raw.featured),
    isNew: Boolean(raw.isNew),
    publishedAt: str(raw.publishedAt),
    isDemo: false,
    seo: mapSeo(raw.seo),
  };
  const salePrice = normalizeSalePrice(price, raw.salePrice);
  if (salePrice !== undefined) product.salePrice = salePrice;
  const details = (raw.details ?? [])
    .filter((d) => optStr(d?.label) && optStr(d?.value))
    .map((d) => ({ label: str(d.label), value: str(d.value) }));
  if (details.length) product.details = details;
  return product;
}

export function mapCategory(raw: RawCategory): Category | null {
  const slug = optStr(raw.slug);
  const title = optStr(raw.title);
  if (!slug || !title) return null;
  return {
    id: raw._id,
    slug,
    title,
    description: str(raw.description),
    // Category.image is required by the content model; without an uploaded
    // asset the UI receives an ImageAsset with neither `url` nor `art`.
    image: toImageAsset(raw.image, title) ?? { alt: title },
    featured: Boolean(raw.featured),
    order: typeof raw.order === 'number' ? raw.order : 9999,
    seo: mapSeo(raw.seo),
  };
}

export function mapNavItems(items: Maybe<RawNavItem[]>): NavItem[] {
  const out: NavItem[] = [];
  for (const item of items ?? []) {
    const label = optStr(item?.label);
    const href = mapInternalHref(item?.link);
    if (!label || !href) continue;
    const nav: NavItem = { label, href };
    const children = mapNavItems(item.children);
    if (children.length) nav.children = children;
    out.push(nav);
  }
  return out;
}

const HOME_SECTION_VALUES: readonly string[] = HOME_SECTION_TYPES.map((t) => t.value);

export function mapHomeSection(raw: RawHomeSection): HomeSection | null {
  if (!raw.type || !HOME_SECTION_VALUES.includes(raw.type)) return null;
  const section: HomeSection = {
    key: raw._key,
    type: raw.type as HomeSectionType,
    visible: raw.visible !== false,
    title: str(raw.title),
  };
  const eyebrow = optStr(raw.eyebrow);
  const intro = optStr(raw.intro);
  const body = splitParagraphs(raw.body);
  const cta = mapCta(raw.cta);
  if (eyebrow) section.eyebrow = eyebrow;
  if (intro) section.intro = intro;
  if (body.length) section.body = body;
  if (cta) section.cta = cta;
  if (typeof raw.limit === 'number' && raw.limit > 0) section.limit = Math.floor(raw.limit);
  return section;
}

/** True when `now` falls inside the announcement's optional window. */
export function isAnnouncementActive(a: Pick<Announcement, 'startsAt' | 'endsAt'>, now: Date = new Date()): boolean {
  const t = now.getTime();
  if (a.startsAt && Date.parse(a.startsAt) > t) return false;
  if (a.endsAt && Date.parse(a.endsAt) <= t) return false;
  return true;
}

export function mapAnnouncement(raw: RawAnnouncement): Announcement | null {
  const title = optStr(raw.title);
  if (!title) return null;
  const a: Announcement = { id: raw._id, title, body: str(raw.body) };
  const cta = mapCta(raw.cta);
  if (cta) a.cta = cta;
  if (optStr(raw.startsAt)) a.startsAt = str(raw.startsAt);
  if (optStr(raw.endsAt)) a.endsAt = str(raw.endsAt);
  return a;
}

/* -------------------------------------------------------------------------- */
/* Fetching                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * Cached fetch: kept indefinitely and invalidated on demand by the Sanity
 * webhook (/api/revalidate) through the `sanity` tag and per-type tags.
 */
/** Draft mode is only available inside a request; build-time calls (generateStaticParams) return false. */
async function isDraftMode(): Promise<boolean> {
  try {
    return (await draftMode()).isEnabled;
  } catch {
    return false;
  }
}

async function sanityFetch<T>(query: string, params: QueryParams, types: readonly string[]): Promise<T> {
  if (await isDraftMode()) {
    // Editors previewing drafts: uncached, server-side token, never sent to the browser.
    return getSanityPreviewClient().fetch<T>(query, params, { cache: 'no-store' });
  }
  return getSanityClient().fetch<T>(query, params, {
    next: { revalidate: false, tags: ['sanity', ...types] },
  });
}

let warnedNoSecret = false;

/**
 * Server-side approval gate (see src/lib/approval/approval.ts).
 *  - With APPROVAL_SIGNING_SECRET: signature + content hash must verify.
 *  - Without it in production: nothing passes (fail closed; config check also blocks this).
 *  - Without it outside production: falls back to the Studio status, with a warning.
 */
export function passesApprovalGate(
  type: ApprovableType,
  row: { _id?: Maybe<string>; approval?: Maybe<Partial<ApprovalRecord>>; approvalSource?: Maybe<Record<string, unknown>> },
  opts: { secret: string; production: boolean; preview: boolean },
): boolean {
  if (opts.preview) return true;
  if (!opts.secret) {
    if (opts.production) return false;
    if (!warnedNoSecret) {
      warnedNoSecret = true;
      console.warn('[approval] APPROVAL_SIGNING_SECRET not set – using Studio approval status only (development).');
    }
    return true;
  }
  if (!row._id || !row.approvalSource) return false;
  return verifyApproval({
    secret: opts.secret,
    documentId: row._id,
    documentType: type,
    doc: row.approvalSource,
    approval: row.approval,
  }).valid;
}

async function gateOptions() {
  return { secret: serverEnv().APPROVAL_SIGNING_SECRET, production: isProduction, preview: await isDraftMode() };
}

function missing(doc: string): Error {
  return new Error(`[sanity] Required document "${doc}" is missing or unpublished.`);
}

export const sanityProvider: ContentProvider = {
  name: 'sanity',

  async getSiteSettings(locale: Locale): Promise<SiteSettings> {
    const data = await sanityFetch<{
      settings: Maybe<{ siteName?: Maybe<string>; tagline?: Maybe<string>; description?: Maybe<string>; seo?: Maybe<RawSeo> }>;
      contact: Maybe<RawContact>;
    }>(SITE_SETTINGS_QUERY, { locale }, ['siteSettings', 'contactInfo']);
    if (!data.settings) throw missing('siteSettings');
    return {
      siteName: str(data.settings.siteName),
      tagline: str(data.settings.tagline),
      description: str(data.settings.description),
      isDemoContent: false,
      contact: mapContactInfo(data.contact),
      seo: mapSeo(data.settings.seo),
    };
  },

  async getNavigation(locale: Locale): Promise<Navigation> {
    const data = await sanityFetch<{
      nav: Maybe<{ main?: Maybe<RawNavItem[]> }>;
      footer: Maybe<{ columns?: Maybe<{ title?: Maybe<string>; links?: Maybe<RawNavItem[]> }[]>; note?: Maybe<string> }>;
    }>(NAVIGATION_QUERY, { locale }, ['navigation', 'footer', 'product', 'category']);
    if (!data.nav) throw missing('navigation');
    const footer: FooterColumn[] = (data.footer?.columns ?? [])
      .map((c) => ({ title: str(c?.title), links: mapNavItems(c?.links) }))
      .filter((c) => c.title && c.links.length > 0);
    return {
      main: mapNavItems(data.nav.main),
      footer,
      footerNote: str(data.footer?.note),
    };
  },

  async getHomePage(locale: Locale): Promise<HomePage> {
    const data = await sanityFetch<
      Maybe<{
        hero?: Maybe<{
          eyebrow?: Maybe<string>;
          headline?: Maybe<string>;
          description?: Maybe<string>;
          primaryCta?: Maybe<RawCta>;
          secondaryCta?: Maybe<RawCta>;
          image?: Maybe<SanityImageResult>;
          mobileImage?: Maybe<SanityImageResult>;
        }>;
        sections?: Maybe<RawHomeSection[]>;
        seo?: Maybe<RawSeo>;
      }>
    >(HOME_PAGE_QUERY, { locale }, ['homePage', 'product', 'category']);
    if (!data) throw missing('homePage');
    const h = data.hero;
    const hero: HomePage['hero'] = { headline: str(h?.headline), description: str(h?.description) };
    const eyebrow = optStr(h?.eyebrow);
    const primaryCta = mapCta(h?.primaryCta);
    const secondaryCta = mapCta(h?.secondaryCta);
    const image = toImageAsset(h?.image);
    const mobileImage = toImageAsset(h?.mobileImage);
    if (eyebrow) hero.eyebrow = eyebrow;
    if (primaryCta) hero.primaryCta = primaryCta;
    if (secondaryCta) hero.secondaryCta = secondaryCta;
    if (image) hero.image = image;
    if (mobileImage) hero.mobileImage = mobileImage;
    return {
      hero,
      sections: (data.sections ?? []).map(mapHomeSection).filter((s): s is HomeSection => s !== null),
      seo: mapSeo(data.seo),
    };
  },

  async getCategories(locale: Locale): Promise<Category[]> {
    const rows = await sanityFetch<RawCategory[]>(CATEGORIES_QUERY, { locale }, ['category']);
    return rows.map(mapCategory).filter((c): c is Category => c !== null);
  },

  async getCategory(locale: Locale, slug: string): Promise<Category | null> {
    const row = await sanityFetch<Maybe<RawCategory>>(CATEGORY_QUERY, { locale, slug }, ['category']);
    return row ? mapCategory(row) : null;
  },

  async getProducts(locale: Locale): Promise<Product[]> {
    const rows = await sanityFetch<RawProduct[]>(PRODUCTS_QUERY, { locale }, ['product', 'category']);
    const gate = await gateOptions();
    return rows
      .filter((r) => passesApprovalGate('product', r, gate))
      .map(mapProduct)
      .filter((p): p is Product => p !== null);
  },

  async getProduct(locale: Locale, slug: string): Promise<Product | null> {
    const row = await sanityFetch<Maybe<RawProduct>>(PRODUCT_QUERY, { locale, slug }, ['product', 'category']);
    if (!row || !passesApprovalGate('product', row, await gateOptions())) return null;
    return mapProduct(row);
  },

  async getPage(locale: Locale, key: PageKey): Promise<Page | null> {
    const row = await sanityFetch<Maybe<RawPage>>(PAGE_QUERY, { locale, key }, ['page']);
    if (!row) return null;
    return {
      key: row.key,
      title: str(row.title),
      intro: str(row.intro),
      body: mapPortableText(row.body),
      // Legal pages are "approved" only when the Studio status AND the server-verified signature agree.
      status: row.isLegal && !passesApprovalGate('page', row, await gateOptions()) ? 'draft' : resolvePageStatus(row),
      isLegal: Boolean(row.isLegal),
      updatedAt: str(row._updatedAt),
      seo: mapSeo(row.seo),
    };
  },

  async getFaqs(locale: Locale): Promise<FaqItem[]> {
    const rows = await sanityFetch<
      { _id: string; question?: Maybe<string>; answer?: Maybe<string>; group?: Maybe<string>; order?: Maybe<number> }[]
    >(FAQS_QUERY, { locale }, ['faqItem']);
    return rows
      .filter((r) => optStr(r.question) && optStr(r.answer))
      .map((r, i) => ({
        id: r._id,
        question: str(r.question),
        answer: str(r.answer),
        group: str(r.group),
        order: typeof r.order === 'number' ? r.order : i,
      }));
  },

  async getAnnouncements(locale: Locale): Promise<Announcement[]> {
    const rows = await sanityFetch<RawAnnouncement[]>(ANNOUNCEMENTS_QUERY, { locale }, ['announcement', 'product', 'category']);
    const now = new Date();
    return rows
      .map(mapAnnouncement)
      .filter((a): a is Announcement => a !== null && isAnnouncementActive(a, now));
  },
};

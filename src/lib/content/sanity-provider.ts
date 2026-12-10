import 'server-only';
import type { QueryParams } from 'next-sanity';
import { draftMode } from 'next/headers';
import { getSanityClient, getSanityPreviewClient } from '@/sanity/client';
import { isProduction, serverEnv } from '@/lib/env';
import { verifyApproval, type ApprovableType, type ApprovalRecord } from '@/lib/approval/approval';
import { toImageAsset, type SanityImageResult } from '@/sanity/image';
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
import { isValidSalePrice } from './pricing';
import {
  BENTO_TILE_SIZES,
  HERO_ART_OPTIONS,
  HERO_LAYER_SLOTS,
  HOME_SECTION_TYPES,
  INFO_CARD_ICONS,
  LAYER_DEPTHS,
  LAYER_SIZES,
  MOTION_PRESETS,
  MOTION_SPEEDS,
  PAGE_SECTION_TYPES,
  resolveSectionLayout,
  STATIC_ROUTE_VALUES,
  TILE_MOTIONS,
  type StaticPathname,
} from '@/sanity/schemaTypes/constants';
import type {
  Announcement,
  Availability,
  BentoTile,
  Category,
  ContactInfo,
  ContentProvider,
  Cta,
  FaqItem,
  FooterColumn,
  Hero,
  HeroLayer,
  HeroMotion,
  HeroScene,
  HomePage,
  HomeSection,
  HomeSectionType,
  ImageAsset,
  InternalHref,
  Locale,
  NavItem,
  Navigation,
  Page,
  PageHero,
  PageKey,
  PageSection,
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
  "productSlug": select(product->approvalStatus == "approved" && product->archived != true && product->hidden != true => product->slug.current),
  "categorySlug": select(category->archived != true && category->visible != false => category->slug.current)
}`;

/**
 * A bento tile's product layer exists only while the referenced product is publicly
 * visible (approved, not archived, not hidden): withdrawing the product removes it
 * from every composition too. Its first catalog photograph is used unless the
 * editor supplied a cut-out of it.
 */
export const PRODUCT_SHOT_PROJECTION = `select(productShot.product->approvalStatus == "approved" && productShot.product->archived != true && productShot.product->hidden != true => productShot{
  "image": coalesce(cutout${IMAGE_PROJECTION}, product->images[0]${IMAGE_PROJECTION}),
  "frame": select(defined(cutout.asset) => "cutout", "plate"),
  position,
  mobilePosition,
  scale
})`;

export const CTA_PROJECTION = `{ "label": ${loc('label')}, "link": link${LINK_PROJECTION}, variant }`;

export const SEO_PROJECTION = `{
  "title": ${loc('title')},
  "description": ${loc('description')},
  noIndex,
  "ogImage": ogImage${IMAGE_PROJECTION}
}`;

const NAV_CHILD_PROJECTION = `{ "label": ${loc('label')}, "link": link${LINK_PROJECTION} }`;

/**
 * Only products an administrator has approved – and that the owner has neither
 * archived ("Í geymslu") nor hidden ("Falin á vefnum") – are ever visible on the site.
 */
export const APPROVED_PRODUCT_FILTER = `_type == "product" && approvalStatus == "approved" && archived != true && hidden != true && defined(slug.current)`;

/**
 * Draft preview ONLY (authenticated draft mode, uncached, noindex): the owner reviews
 * products before approving them, so the approval status is not required here –
 * otherwise every pending product (and every category holding only pending products)
 * looks empty in the preview. Archived and hidden products stay out. Pending products
 * are marked `previewUnapproved` and labelled in the preview. Public reads never use this.
 */
export const PREVIEW_PRODUCT_FILTER = `_type == "product" && archived != true && hidden != true && defined(slug.current)`;

/**
 * Categories visitors may see: not archived, not switched off (`visible: false`), and
 * not under a switched-off parent (hiding a category hides its subcategories too).
 * Categories are at most two levels deep (enforced in the Studio), so one parent hop suffices.
 */
export const PUBLIC_CATEGORY_FILTER = `_type == "category" && defined(slug.current) && archived != true && visible != false && parent->visible != false`;

/**
 * Raw (unresolved, all-locale) substantive fields + the signed approval record,
 * so the server can verify approvals against the CURRENT content.
 * Must mirror SUBSTANTIVE_FIELDS in src/lib/approval/approval.ts.
 */
export const APPROVAL_PROJECTION = (type: ApprovableType) =>
  type === 'product'
    ? `"approval": approval{contentHash, approvedBy, approvedAt, signature},
  "approvalSource": { title, slug, shortDescription, description, categories, primaryCategory, details, price, salePrice, onSale, saleStart, saleEnd, images, seo }`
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
  onSale,
  saleStart,
  saleEnd,
  availability,
  "categorySlugs": categories[]->slug.current,
  "primaryCategorySlug": primaryCategory->slug.current,
  "images": images[]${IMAGE_PROJECTION},
  "details": details[]{ "label": ${loc('label')}, "value": ${loc('value')} },
  featured,
  isNew,
  publishedAt,
  approvalStatus,
  "seo": seo${SEO_PROJECTION},
  ${APPROVAL_PROJECTION('product')}
}`;

const CATEGORY_PROJECTION = `{
  _id,
  "slug": slug.current,
  "title": ${loc('title')},
  "description": ${loc('description')},
  "image": image${IMAGE_PROJECTION},
  "heroImage": heroImage${IMAGE_PROJECTION},
  "heroMobileImage": heroMobileImage${IMAGE_PROJECTION},
  featured,
  order,
  "parentSlug": parent->slug.current,
  showInMenu,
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
      // The "Categories" item lists the live category tree unless the editor picked children by hand,
      // so a category created in the Studio appears in the menu without editing the navigation.
      "categoryMenu": _key == "Categories" && coalesce(count(children), 0) == 0,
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
    "scenes": scenes[]{
      _key,
      "eyebrow": ${loc('eyebrow')},
      "headline": ${loc('headline')},
      "description": ${loc('description')},
      "primaryCta": primaryCta${CTA_PROJECTION},
      "secondaryCta": secondaryCta${CTA_PROJECTION},
      "image": image${IMAGE_PROJECTION},
      "mobileImage": mobileImage${IMAGE_PROJECTION},
      "layers": layers[]{ _key, "image": image${IMAGE_PROJECTION}, art, slot, depth, size, hideOnMobile },
      lighting
    },
    "motion": motion{ enabled, preset, speed, sceneDuration, autoRotate, transitionSeconds },
    "video": video{ "src": file.asset->url, "poster": poster${IMAGE_PROJECTION} },
    visualPreset,
    animationIntensity,
    backgroundTreatment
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
    limit,
    "productSlugs": products[]->slug.current,
    layout,
    lighting,
    "image": image${IMAGE_PROJECTION},
    "mobileImage": mobileImage${IMAGE_PROJECTION},
    art,
    visualPreset,
    animationIntensity,
    backgroundTreatment,
    "tiles": tiles[]{
      _key,
      "eyebrow": ${loc('eyebrow')},
      "title": ${loc('title')},
      "description": ${loc('description')},
      visible,
      "image": image${IMAGE_PROJECTION},
      "mobileImage": mobileImage${IMAGE_PROJECTION},
      "foreground": foreground${IMAGE_PROJECTION},
      "product": ${PRODUCT_SHOT_PROJECTION},
      animationIntensity,
      art,
      "link": link${LINK_PROJECTION},
      size,
      motion,
      lighting,
      overlay,
      textPlacement,
      aspect
    }
  },
  "seo": seo${SEO_PROJECTION}
}`;

export const CATEGORIES_QUERY = `*[${PUBLIC_CATEGORY_FILTER}] | order(coalesce(order, 9999) asc, title.is asc)${CATEGORY_PROJECTION}`;
export const CATEGORY_QUERY = `*[${PUBLIC_CATEGORY_FILTER} && slug.current == $slug][0]${CATEGORY_PROJECTION}`;
export const PRODUCTS_QUERY = `*[${APPROVED_PRODUCT_FILTER}] | order(publishedAt desc)${PRODUCT_PROJECTION}`;
export const PRODUCT_QUERY = `*[${APPROVED_PRODUCT_FILTER} && slug.current == $slug][0]${PRODUCT_PROJECTION}`;
export const PREVIEW_PRODUCTS_QUERY = `*[${PREVIEW_PRODUCT_FILTER}] | order(publishedAt desc)${PRODUCT_PROJECTION}`;
export const PREVIEW_PRODUCT_QUERY = `*[${PREVIEW_PRODUCT_FILTER} && slug.current == $slug][0]${PRODUCT_PROJECTION}`;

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
  "hero": hero{ visible, "image": image${IMAGE_PROJECTION}, "mobileImage": mobileImage${IMAGE_PROJECTION} },
  "sections": sections[]{
    _key,
    _type,
    visible,
    "eyebrow": ${loc('eyebrow')},
    "title": ${loc('title')},
    "body": ${loc('body')},
    "image": image${IMAGE_PROJECTION},
    "mobileImage": mobileImage${IMAGE_PROJECTION},
    mediaSide,
    "cta": cta${CTA_PROJECTION},
    "cards": cards[]{ _key, icon, "title": ${loc('title')}, "text": ${loc('text')}, "highlight": ${loc('highlight')}, "image": image${IMAGE_PROJECTION} },
    "note": ${loc('note')},
    decoration,
    "videoUrl": video.asset->url,
    "poster": poster${IMAGE_PROJECTION},
    "images": images[]${IMAGE_PROJECTION}
  },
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
  categoryMenu?: Maybe<boolean>;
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
  onSale?: Maybe<boolean>;
  saleStart?: Maybe<string>;
  saleEnd?: Maybe<string>;
  availability?: Maybe<string>;
  categorySlugs?: Maybe<Maybe<string>[]>;
  primaryCategorySlug?: Maybe<string>;
  images?: Maybe<Maybe<SanityImageResult>[]>;
  details?: Maybe<{ label?: Maybe<string>; value?: Maybe<string> }[]>;
  featured?: Maybe<boolean>;
  isNew?: Maybe<boolean>;
  publishedAt?: Maybe<string>;
  approvalStatus?: Maybe<string>;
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
  heroImage?: Maybe<SanityImageResult>;
  heroMobileImage?: Maybe<SanityImageResult>;
  featured?: Maybe<boolean>;
  order?: Maybe<number>;
  parentSlug?: Maybe<string>;
  showInMenu?: Maybe<boolean>;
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
  hero?: Maybe<{ visible?: Maybe<boolean>; image?: Maybe<SanityImageResult>; mobileImage?: Maybe<SanityImageResult> }>;
  sections?: Maybe<RawPageSection[]>;
  approval?: Maybe<Partial<ApprovalRecord>>;
  approvalSource?: Maybe<Record<string, unknown>>;
}
export interface RawInfoCard {
  _key: string;
  icon?: Maybe<string>;
  title?: Maybe<string>;
  text?: Maybe<string>;
  highlight?: Maybe<string>;
  image?: Maybe<SanityImageResult>;
}
export interface RawPageSection {
  _key: string;
  _type?: Maybe<string>;
  visible?: Maybe<boolean>;
  eyebrow?: Maybe<string>;
  title?: Maybe<string>;
  body?: Maybe<string>;
  image?: Maybe<SanityImageResult>;
  mobileImage?: Maybe<SanityImageResult>;
  mediaSide?: Maybe<string>;
  cta?: Maybe<RawCta>;
  cards?: Maybe<RawInfoCard[]>;
  note?: Maybe<string>;
  decoration?: Maybe<string>;
  videoUrl?: Maybe<string>;
  poster?: Maybe<SanityImageResult>;
  images?: Maybe<SanityImageResult[]>;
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
  productSlugs?: Maybe<Maybe<string>[]>;
  layout?: Maybe<string>;
  lighting?: Maybe<string>;
  image?: Maybe<SanityImageResult>;
  mobileImage?: Maybe<SanityImageResult>;
  art?: Maybe<string>;
  tiles?: Maybe<RawBentoTile[]>;
  visualPreset?: Maybe<string>;
  animationIntensity?: Maybe<string>;
  backgroundTreatment?: Maybe<string>;
}
export interface RawBentoTile {
  _key: string;
  eyebrow?: Maybe<string>;
  title?: Maybe<string>;
  description?: Maybe<string>;
  visible?: Maybe<boolean>;
  image?: Maybe<SanityImageResult>;
  mobileImage?: Maybe<SanityImageResult>;
  foreground?: Maybe<SanityImageResult>;
  product?: Maybe<{ image?: Maybe<SanityImageResult>; frame?: Maybe<string>; position?: Maybe<string>; mobilePosition?: Maybe<string>; scale?: Maybe<string> }>;
  animationIntensity?: Maybe<string>;
  art?: Maybe<string>;
  link?: Maybe<RawLink>;
  size?: Maybe<string>;
  motion?: Maybe<string>;
  lighting?: Maybe<string>;
  overlay?: Maybe<string>;
  textPlacement?: Maybe<string>;
  aspect?: Maybe<string>;
}
export interface RawHeroLayer {
  _key: string;
  image?: Maybe<SanityImageResult>;
  art?: Maybe<string>;
  slot?: Maybe<string>;
  depth?: Maybe<string>;
  size?: Maybe<string>;
  hideOnMobile?: Maybe<boolean>;
}
export interface RawHeroScene {
  _key: string;
  eyebrow?: Maybe<string>;
  headline?: Maybe<string>;
  description?: Maybe<string>;
  primaryCta?: Maybe<RawCta>;
  secondaryCta?: Maybe<RawCta>;
  image?: Maybe<SanityImageResult>;
  mobileImage?: Maybe<SanityImageResult>;
  layers?: Maybe<RawHeroLayer[]>;
  lighting?: Maybe<string>;
}
export interface RawHero {
  scenes?: Maybe<RawHeroScene[]>;
  motion?: Maybe<{
    enabled?: Maybe<boolean>;
    preset?: Maybe<string>;
    speed?: Maybe<string>;
    sceneDuration?: Maybe<number>;
    autoRotate?: Maybe<boolean>;
    transitionSeconds?: Maybe<number>;
  }>;
  video?: Maybe<{ src?: Maybe<string>; poster?: Maybe<SanityImageResult> }>;
  visualPreset?: Maybe<string>;
  animationIntensity?: Maybe<string>;
  backgroundTreatment?: Maybe<string>;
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

/**
 * Sale price is only kept when it is a whole number above 0 and strictly lower than the price.
 * Whether the sale is active NOW (switch and dates) is decided at render time by
 * `publicProduct` (category-tree.ts) with `isSaleActive` (pricing.ts).
 */
export function normalizeSalePrice(price: number, salePrice: Maybe<number>): number | undefined {
  return isValidSalePrice(price, salePrice) ? (salePrice as number) : undefined;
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
  if (typeof raw.onSale === 'boolean') product.onSale = raw.onSale;
  if (optStr(raw.saleStart)) product.saleStart = str(raw.saleStart);
  if (optStr(raw.saleEnd)) product.saleEnd = str(raw.saleEnd);
  const primary = optStr(raw.primaryCategorySlug);
  if (primary && product.categorySlugs.includes(primary)) product.primaryCategorySlug = primary;
  const details = (raw.details ?? [])
    .filter((d) => optStr(d?.label) && optStr(d?.value))
    .map((d) => ({ label: str(d.label), value: str(d.value) }));
  if (details.length) product.details = details;
  if (raw.approvalStatus !== 'approved') product.previewUnapproved = true;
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
    ...optional('heroImage', toImageAsset(raw.heroImage, title)),
    ...optional('heroMobileImage', toImageAsset(raw.heroMobileImage, title)),
    featured: Boolean(raw.featured),
    order: typeof raw.order === 'number' ? raw.order : 9999,
    ...optional('parentSlug', optStr(raw.parentSlug) || undefined),
    ...(raw.showInMenu === false ? { showInMenu: false } : {}),
    seo: mapSeo(raw.seo),
  };
}

/** Spread helper: `{ [key]: value }` only when value is defined. */
function optional<K extends string, V>(key: K, value: V | undefined | null): { [P in K]?: V } {
  return (value === undefined || value === null ? {} : { [key]: value }) as { [P in K]?: V };
}

export function mapPageHero(raw: RawPage['hero']): PageHero | undefined {
  if (!raw || raw.visible === false) return undefined;
  const image = toImageAsset(raw.image);
  if (!image) return undefined;
  return { image, ...optional('mobileImage', toImageAsset(raw.mobileImage)) };
}

/**
 * One content-page section. Hidden sections, unknown `_type`s and sections
 * missing the media they exist to show are dropped.
 */
export function mapPageSection(raw: RawPageSection): PageSection | null {
  if (raw.visible === false) return null;
  const type = PAGE_SECTION_TYPES.find((t) => t.schemaType === raw._type)?.value;
  if (!type) return null;
  const image = toImageAsset(raw.image);
  const section: PageSection = {
    key: raw._key,
    type,
    ...optional('eyebrow', optStr(raw.eyebrow)),
    ...optional('title', optStr(raw.title)),
    ...optional('image', image),
    ...optional('mobileImage', toImageAsset(raw.mobileImage)),
    ...optional('cta', mapCta(raw.cta)),
    ...optional('note', optStr(raw.note)),
  };
  const body = splitParagraphs(raw.body);
  if (body.length) section.body = body;
  if (raw.mediaSide === 'left' || raw.mediaSide === 'right') section.mediaSide = raw.mediaSide;
  if (raw.decoration === 'route') section.decoration = 'route';
  switch (type) {
    case 'imageFeature':
    case 'imageBand':
      if (!image) return null;
      break;
    case 'infoCards': {
      const cards = (raw.cards ?? []).flatMap((c) => {
        const title = optStr(c?.title);
        const text = optStr(c?.text);
        if (!title || !text) return [];
        return [{
          key: c._key,
          icon: pickPreset(INFO_CARD_ICONS, c.icon) ?? 'package',
          title,
          text,
          ...optional('highlight', optStr(c.highlight)),
          ...optional('image', toImageAsset(c.image)),
        }];
      });
      if (!cards.length) return null;
      section.cards = cards;
      break;
    }
    case 'animatedMedia': {
      const poster = toImageAsset(raw.poster);
      if (!poster) return null;
      // Without a video file the poster still renders as a still image.
      section.media = { src: optStr(raw.videoUrl) ?? '', poster, width: poster.width, height: poster.height };
      break;
    }
    case 'gallery': {
      const images = (raw.images ?? []).map((img) => toImageAsset(img)).filter((i): i is ImageAsset => Boolean(i));
      if (images.length < 2) return null;
      section.images = images;
      break;
    }
  }
  return section;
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
    if (item.categoryMenu === true) nav.categoryMenu = true;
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
  // Dangling references (deleted products) project to null; drop them.
  const productSlugs = (raw.productSlugs ?? []).filter((slug): slug is string => typeof slug === 'string' && slug.length > 0);
  if (productSlugs.length) section.productSlugs = productSlugs;
  section.layout = resolveSectionLayout(section.type, raw.layout);
  if (typeof raw.lighting === 'string' && raw.lighting) section.lighting = normalizeLighting(raw.lighting);
  const image = toImageAsset(raw.image);
  if (image) section.image = image;
  const mobileImage = toImageAsset(raw.mobileImage);
  if (mobileImage) section.mobileImage = mobileImage;
  const art = pickPreset(HERO_ART_OPTIONS, raw.art);
  if (art) section.art = art;
  section.visual = normalizeSectionVisual(raw);
  if (section.type === 'bento') {
    const tiles = (raw.tiles ?? []).map(mapBentoTile).filter((t): t is BentoTile => t !== null);
    // A bento section without any usable tile renders nothing – drop it.
    if (tiles.length === 0) return null;
    section.tiles = tiles;
  }
  return section;
}

/* Hero & bento presets: closed lists; anything unknown falls back safely. */

type PresetList<T extends string> = readonly { value: T }[];

/** The value if it is one of the preset list's values, else undefined. */
export function pickPreset<T extends string>(list: PresetList<T>, value: unknown): T | undefined {
  return list.some((o) => o.value === value) ? (value as T) : undefined;
}

/** The value if valid, else the list's first entry (the schema default). */
const presetOr = <T extends string>(list: PresetList<T>, value: unknown): T => pickPreset(list, value) ?? list[0]!.value;

export const DEFAULT_HERO_MOTION: HeroMotion = { enabled: true, preset: 'float', speed: 'normal', sceneDuration: 9, autoRotate: true, transitionSeconds: 2.2 };
const SCENE_DURATION_MIN = 5;
const SCENE_DURATION_MAX = 20;
const TRANSITION_MIN = 0.6;
const TRANSITION_MAX = 4;

export function mapHeroMotion(raw: RawHero['motion']): HeroMotion {
  const d = DEFAULT_HERO_MOTION;
  const duration = typeof raw?.sceneDuration === 'number' && Number.isFinite(raw.sceneDuration) ? Math.round(raw.sceneDuration) : d.sceneDuration;
  const fade = typeof raw?.transitionSeconds === 'number' && Number.isFinite(raw.transitionSeconds) ? Math.round(raw.transitionSeconds * 10) / 10 : d.transitionSeconds;
  return {
    enabled: raw?.enabled !== false,
    preset: pickPreset(MOTION_PRESETS, raw?.preset) ?? d.preset,
    speed: pickPreset(MOTION_SPEEDS, raw?.speed) ?? d.speed,
    sceneDuration: Math.min(SCENE_DURATION_MAX, Math.max(SCENE_DURATION_MIN, duration)),
    autoRotate: raw?.autoRotate !== false,
    transitionSeconds: Math.min(TRANSITION_MAX, Math.max(TRANSITION_MIN, fade)),
  };
}

/** A layer needs a photograph or a valid art preset; otherwise it is dropped. */
export function mapHeroLayer(raw: RawHeroLayer): HeroLayer | null {
  const image = toImageAsset(raw.image);
  const art = pickPreset(HERO_ART_OPTIONS, raw.art);
  if (!image && !art) return null;
  const layer: HeroLayer = {
    key: raw._key,
    slot: presetOr(HERO_LAYER_SLOTS, raw.slot),
    depth: presetOr(LAYER_DEPTHS, raw.depth),
    size: presetOr(LAYER_SIZES, raw.size),
  };
  if (image) layer.image = image;
  if (art) layer.art = art;
  if (raw.hideOnMobile === true) layer.hideOnMobile = true;
  return layer;
}

/** A scene needs a headline; otherwise it is dropped. */
export function mapHeroScene(raw: RawHeroScene): HeroScene | null {
  const headline = optStr(raw.headline);
  if (!headline) return null;
  const scene: HeroScene = {
    key: raw._key,
    headline,
    description: str(raw.description),
    layers: (raw.layers ?? []).map(mapHeroLayer).filter((l): l is HeroLayer => l !== null),
    lighting: normalizeLighting(raw.lighting),
  };
  const eyebrow = optStr(raw.eyebrow);
  const primaryCta = mapCta(raw.primaryCta);
  const secondaryCta = mapCta(raw.secondaryCta);
  const image = toImageAsset(raw.image);
  const mobileImage = toImageAsset(raw.mobileImage);
  if (eyebrow) scene.eyebrow = eyebrow;
  if (primaryCta) scene.primaryCta = primaryCta;
  if (secondaryCta) scene.secondaryCta = secondaryCta;
  if (image) scene.image = image;
  if (mobileImage) scene.mobileImage = mobileImage;
  return scene;
}

/** Null when no scene is usable – the caller treats that as missing content. */
export function mapHero(raw: Maybe<RawHero>): Hero | null {
  const scenes = (raw?.scenes ?? []).map(mapHeroScene).filter((s): s is HeroScene => s !== null);
  if (scenes.length === 0) return null;
  const hero: Hero = { scenes, motion: mapHeroMotion(raw?.motion), visual: normalizeHeroVisual(raw) };
  const src = optStr(raw?.video?.src);
  if (src) {
    const poster = toImageAsset(raw?.video?.poster);
    hero.video = poster ? { src, poster } : { src };
  }
  return hero;
}

/**
 * A tile needs a title and must not be hidden by the editor; it shows a
 * photograph if set, else the art preset. Text always stays HTML.
 */
export function mapBentoTile(raw: RawBentoTile): BentoTile | null {
  if (raw.visible === false) return null;
  const title = optStr(raw.title);
  if (!title) return null;
  const tile: BentoTile = {
    key: raw._key,
    title,
    size: presetOr(BENTO_TILE_SIZES, raw.size),
    motion: presetOr(TILE_MOTIONS, raw.motion),
    lighting: normalizeLighting(raw.lighting),
    overlay: normalizeOverlay(raw.overlay),
    textPlacement: normalizeTextPlacement(raw.textPlacement),
    aspect: normalizeAspect(raw.aspect),
  };
  const eyebrow = optStr(raw.eyebrow);
  const description = optStr(raw.description);
  const image = toImageAsset(raw.image);
  const mobileImage = toImageAsset(raw.mobileImage);
  const foreground = toImageAsset(raw.foreground);
  if (mobileImage) tile.mobileImage = mobileImage;
  if (foreground) tile.foreground = foreground;
  const productImage = toImageAsset(raw.product?.image);
  if (productImage) {
    const position = normalizeProductPosition(raw.product?.position);
    tile.product = {
      image: productImage,
      frame: normalizeProductFrame(raw.product?.frame),
      position,
      // Phones follow the desktop position unless the editor chose otherwise.
      mobilePosition: normalizeProductMobilePosition(raw.product?.mobilePosition ?? position),
      scale: normalizeProductScale(raw.product?.scale),
    };
  }
  if (raw.animationIntensity) tile.intensity = normalizeIntensity(raw.animationIntensity);
  const art = pickPreset(HERO_ART_OPTIONS, raw.art);
  const href = mapInternalHref(raw.link);
  if (eyebrow) tile.eyebrow = eyebrow;
  if (description) tile.description = description;
  if (image) tile.image = image;
  if (art) tile.art = art;
  if (href) tile.href = href;
  return tile;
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
 * Cached fetch: invalidated on demand by the Sanity webhook (/api/revalidate)
 * through the `sanity` tag and per-type tags. SAFETY_NET_SECONDS is a fallback
 * so a published change still appears (within minutes, without a redeploy) when
 * the webhook is misconfigured or a delivery fails. It also bounds how long a
 * scheduled sale (saleStart / saleEnd) can lag: no document changes when a sale
 * starts or ends, so pages re-render – and re-evaluate isSaleActive – at most
 * SAFETY_NET_SECONDS later. Reads go through the Sanity
 * CDN, so the extra requests stay far inside the Free plan.
 * CONTENT_SAFETY_NET_SECONDS (60–86400, default 600) lets a host with a write
 * quota on its cache (Cloudflare Workers KV Free: 1,000 writes/day) re-render
 * less often; see docs/CLOUDFLARE_DEPLOYMENT.md before changing it.
 */
export function safetyNetSeconds(raw: string | undefined = process.env.CONTENT_SAFETY_NET_SECONDS): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 60 && n <= 86_400 ? n : 600;
}
const SAFETY_NET_SECONDS = safetyNetSeconds();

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
    next: { revalidate: SAFETY_NET_SECONDS, tags: ['sanity', ...types] },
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
        hero?: Maybe<RawHero>;
        sections?: Maybe<RawHomeSection[]>;
        seo?: Maybe<RawSeo>;
      }>
    >(HOME_PAGE_QUERY, { locale }, ['homePage', 'product', 'category']);
    if (!data) throw missing('homePage');
    // No usable scene = no hero = treat like a missing home page (the caller
    // falls back exactly as it does when the document does not exist).
    const hero = mapHero(data.hero);
    if (!hero) throw missing('homePage');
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
    const gate = await gateOptions();
    const rows = await sanityFetch<RawProduct[]>(gate.preview ? PREVIEW_PRODUCTS_QUERY : PRODUCTS_QUERY, { locale }, ['product', 'category']);
    return rows
      .filter((r) => passesApprovalGate('product', r, gate))
      .map(mapProduct)
      .filter((p): p is Product => p !== null);
  },

  async getProduct(locale: Locale, slug: string): Promise<Product | null> {
    const gate = await gateOptions();
    const row = await sanityFetch<Maybe<RawProduct>>(gate.preview ? PREVIEW_PRODUCT_QUERY : PRODUCT_QUERY, { locale, slug }, ['product', 'category']);
    if (!row || !passesApprovalGate('product', row, gate)) return null;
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
      // Legal pages never get imagery: their approved content is text only.
      hero: row.isLegal ? undefined : mapPageHero(row.hero),
      sections: row.isLegal ? [] : (row.sections ?? []).map(mapPageSection).filter((x): x is PageSection => x !== null),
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

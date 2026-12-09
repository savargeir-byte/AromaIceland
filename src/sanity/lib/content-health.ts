/**
 * Pure helpers behind the owner tools (Yfirlit, Vörur, Þýðingar, SEO).
 * No React, no network: everything here is unit tested in Node.
 *
 * The tools fetch raw documents (published AND drafts, perspective "raw") and
 * these helpers turn them into counts, lists and warnings. Nothing here can
 * verify an approval signature – only the website server holds that secret –
 * so "needs review" is an honest ESTIMATE and is labelled as such in the UI.
 */

import { summarizeHomeMedia } from './home-media';
import { isLegallyExcluded } from './legal-exclusions';
import { saleView, type SaleView } from './pricing-view';

export type SanityDoc = {
  _id: string;
  _type: string;
  _updatedAt?: string;
  _createdAt?: string;
  [key: string]: unknown;
};

export const CONTENT_TYPES = [
  'product',
  'category',
  'page',
  'faqItem',
  'announcement',
  'homePage',
  'siteSettings',
  'navigation',
  'footer',
  'contactInfo',
] as const;
export type ContentType = (typeof CONTENT_TYPES)[number];

export const TYPE_LABELS: Record<string, string> = {
  product: 'Vara',
  category: 'Flokkur',
  page: 'Síða',
  faqItem: 'Spurning',
  announcement: 'Tilkynning',
  homePage: 'Forsíða',
  siteSettings: 'Stillingar',
  navigation: 'Valmynd',
  footer: 'Síðufótur',
  contactInfo: 'Tengiliðaupplýsingar',
};

/** GROQ used by the tools. Always fetched with `perspective: 'raw'` so drafts are included. */
export const CONTENT_QUERY = `*[_type in $types && !(_id in path("versions.**"))]`;

/* -------------------------------------------------------------------------- */
/* Values and translations                                                     */
/* -------------------------------------------------------------------------- */

export function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

const LOCALE_KEYS = new Set(['_type', '_key', 'is', 'en']);

/** `{ is, en }` objects (localeString / localeText / localeBlockContent). */
export function isLocalizedObject(value: unknown): value is { is?: unknown; en?: unknown } {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const v = value as Record<string, unknown>;
  if (typeof v._type === 'string' && v._type.startsWith('locale')) return true;
  const keys = Object.keys(v);
  return keys.length > 0 && keys.every((k) => LOCALE_KEYS.has(k)) && ('is' in v || 'en' in v);
}

/**
 * Which language is missing from a localized value: 'is', 'en' or null.
 * A completely empty field is not a translation gap (it is just empty).
 */
export function translationGap(value: unknown): 'is' | 'en' | null {
  if (!isLocalizedObject(value)) return null;
  const isEmpty = isEmptyValue(value.is);
  const enEmpty = isEmptyValue(value.en);
  if (isEmpty && enEmpty) return null;
  if (isEmpty) return 'is';
  if (enEmpty) return 'en';
  return null;
}

export interface TranslationGap {
  /** Machine path, e.g. "hero.scenes[0].headline". */
  path: string;
  /** Human, Icelandic label, e.g. "Aðalmynd › Senur 1 › Fyrirsögn". */
  label: string;
  missing: 'is' | 'en';
}

export const FIELD_LABELS: Record<string, string> = {
  title: 'Heiti',
  shortDescription: 'Stutt lýsing',
  description: 'Lýsing',
  details: 'Nánari upplýsingar',
  label: 'Merki',
  value: 'Gildi',
  alt: 'Lýsing myndar',
  images: 'Myndir',
  image: 'Mynd',
  mobileImage: 'Mynd fyrir síma',
  seo: 'SEO',
  ogImage: 'Deilimynd',
  hero: 'Aðalmynd',
  scenes: 'Sena',
  layers: 'Myndlag',
  headline: 'Fyrirsögn',
  eyebrow: 'Smáfyrirsögn',
  primaryCta: 'Aðalhnappur',
  secondaryCta: 'Aukahnappur',
  cta: 'Hnappur',
  sections: 'Hluti',
  tiles: 'Myndreitur',
  intro: 'Inngangur',
  body: 'Meginmál',
  question: 'Spurning',
  answer: 'Svar',
  group: 'Flokkur spurningar',
  siteName: 'Heiti vefs',
  tagline: 'Slagorð',
  main: 'Valmynd',
  children: 'Undirvalmynd',
  columns: 'Dálkur',
  links: 'Tengill',
  note: 'Neðanmálstexti',
  methods: 'Afhendingarleið',
  name: 'Heiti',
  estimate: 'Afhendingartími',
  notes: 'Athugasemdir',
  openingHours: 'Opnunartími',
};

const humanSegment = (segment: string | number): string =>
  typeof segment === 'number' ? `${segment + 1}` : (FIELD_LABELS[segment] ?? segment);

export function humanPath(path: (string | number)[]): string {
  const parts: string[] = [];
  for (const seg of path) {
    if (typeof seg === 'number' && parts.length) parts[parts.length - 1] = `${parts[parts.length - 1]} ${seg + 1}`;
    else parts.push(humanSegment(seg));
  }
  return parts.join(' › ');
}

const machinePath = (path: (string | number)[]) =>
  path.map((seg, i) => (typeof seg === 'number' ? `[${seg}]` : i === 0 ? seg : `.${seg}`)).join('');

/** Every localized value in a document that is missing one language. */
export function findTranslationGaps(doc: unknown): TranslationGap[] {
  const out: TranslationGap[] = [];
  const walk = (value: unknown, path: (string | number)[]) => {
    if (!value || typeof value !== 'object') return;
    if (isLocalizedObject(value)) {
      const missing = translationGap(value);
      if (missing) out.push({ path: machinePath(path), label: humanPath(path), missing });
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((item, i) => walk(item, [...path, i]));
      return;
    }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('_') || key === 'approval' || key === 'asset') continue;
      walk(child, [...path, key]);
    }
  };
  walk(doc, []);
  return out;
}

/* -------------------------------------------------------------------------- */
/* Drafts and publication                                                      */
/* -------------------------------------------------------------------------- */

export const publishedIdOf = (id: string) => id.replace(/^drafts\./, '');
export const isDraft = (id: string) => id.startsWith('drafts.');

export interface DocEntry {
  /** Published document id (the id the website uses). */
  id: string;
  type: string;
  published?: SanityDoc;
  draft?: SanityDoc;
}

export type PublicationState = 'published' | 'changed' | 'draft';

/** Merge published + draft documents into one entry per published id. Versions (releases) are ignored. */
export function groupDocuments(rows: SanityDoc[]): DocEntry[] {
  const map = new Map<string, DocEntry>();
  for (const row of rows) {
    if (!row?._id || row._id.startsWith('versions.')) continue;
    const id = publishedIdOf(row._id);
    const entry = map.get(id) ?? { id, type: row._type };
    if (isDraft(row._id)) entry.draft = row;
    else entry.published = row;
    map.set(id, entry);
  }
  return [...map.values()];
}

/** The newest version the owner sees in the editor: draft if any, else published. */
export const latest = (entry: DocEntry): SanityDoc => (entry.draft ?? entry.published)!;

export function publicationState(entry: DocEntry): PublicationState {
  if (entry.published && entry.draft) return 'changed';
  if (entry.published) return 'published';
  return 'draft';
}

export const PUBLICATION_LABELS: Record<PublicationState, string> = {
  published: 'Birt',
  changed: 'Birt með óbirtum breytingum',
  draft: 'Drög',
};

export const updatedAt = (entry: DocEntry): string => {
  const a = entry.draft?._updatedAt ?? '';
  const b = entry.published?._updatedAt ?? '';
  return a > b ? a : b;
};

/* -------------------------------------------------------------------------- */
/* Titles                                                                      */
/* -------------------------------------------------------------------------- */

const localized = (v: unknown): string | undefined => {
  if (typeof v === 'string') return v.trim() || undefined;
  if (isLocalizedObject(v)) {
    const is = typeof v.is === 'string' ? v.is.trim() : '';
    const en = typeof v.en === 'string' ? v.en.trim() : '';
    return is || en || undefined;
  }
  return undefined;
};

const SINGLETON_TITLES: Record<string, string> = {
  homePage: 'Forsíða',
  siteSettings: 'Stillingar',
  navigation: 'Valmynd',
  footer: 'Síðufótur',
  contactInfo: 'Tengiliðaupplýsingar',
};

export function docTitle(doc: SanityDoc | undefined): string {
  if (!doc) return '(óþekkt skjal)';
  if (SINGLETON_TITLES[doc._type]) return SINGLETON_TITLES[doc._type]!;
  return localized(doc.title) ?? localized(doc.question) ?? `(${(TYPE_LABELS[doc._type] ?? doc._type).toLowerCase()} án heitis)`;
}

/* -------------------------------------------------------------------------- */
/* Products                                                                    */
/* -------------------------------------------------------------------------- */

export type ApprovalState = 'approved' | 'pending' | 'rejected' | 'archived';

export const APPROVAL_LABELS: Record<ApprovalState, string> = {
  approved: 'Samþykkt',
  pending: 'Bíður samþykkis',
  rejected: 'Hafnað',
  archived: 'Í geymslu',
};

/** Time an approval may precede the last save and still count as "unchanged" (the approval itself saves the document). */
export const APPROVAL_GRACE_MS = 2 * 60 * 1000;

type ProductDoc = SanityDoc & {
  approvalStatus?: string;
  archived?: boolean;
  approval?: { approvedAt?: string; signature?: string };
  images?: unknown[];
  categories?: { _ref?: string }[];
  primaryCategory?: { _ref?: string };
  price?: number;
  salePrice?: number;
  onSale?: boolean;
  saleStart?: string;
  saleEnd?: string;
  availability?: string;
  isNew?: boolean;
  featured?: boolean;
  hidden?: boolean;
  slug?: { current?: string };
};

export function approvalState(doc: SanityDoc | undefined): ApprovalState {
  const p = doc as ProductDoc | undefined;
  if (p?.archived) return 'archived';
  if (p?.approvalStatus === 'approved') return 'approved';
  if (p?.approvalStatus === 'rejected') return 'rejected';
  return 'pending';
}

/**
 * ESTIMATE of whether an administrator should look at the product: it is
 * pending, it has unpublished changes, or it was saved after its approval
 * (substantive edits invalidate the server signature). The website server is
 * the only place that can tell for certain.
 */
export function needsReview(entry: DocEntry): boolean {
  const doc = latest(entry) as ProductDoc;
  const state = approvalState(doc);
  if (state === 'archived' || state === 'rejected') return false;
  if (state === 'pending') return true;
  if (entry.draft) return true;
  const approvedAt = doc.approval?.approvedAt ? Date.parse(doc.approval.approvedAt) : NaN;
  if (!doc.approval?.signature || Number.isNaN(approvedAt)) return true;
  const saved = doc._updatedAt ? Date.parse(doc._updatedAt) : NaN;
  return !Number.isNaN(saved) && saved - approvedAt > APPROVAL_GRACE_MS;
}

/** Approved, published and not archived – what the Studio believes is on the website. */
export function isLiveProduct(entry: DocEntry): boolean {
  return Boolean(entry.published) && approvalState(entry.published) === 'approved';
}

export const imageCount = (doc: SanityDoc | undefined) => {
  const images = (doc as ProductDoc | undefined)?.images;
  return Array.isArray(images) ? images.filter((img) => (img as { asset?: unknown })?.asset).length : 0;
};

/** Images that have an asset AND an Icelandic (or plain) alt text. */
export const imagesWithAlt = (doc: SanityDoc | undefined) => {
  const images = (doc as ProductDoc | undefined)?.images;
  if (!Array.isArray(images)) return 0;
  return images.filter((img) => {
    const i = img as { asset?: unknown; alt?: unknown };
    if (!i?.asset) return false;
    if (typeof i.alt === 'string') return i.alt.trim() !== '';
    const alt = i.alt as { is?: unknown } | undefined;
    return typeof alt?.is === 'string' && alt.is.trim() !== '';
  }).length;
};

/** First image's asset reference id, e.g. "image-abc-800x600-jpg". */
export function firstImageRef(doc: SanityDoc | undefined): string | undefined {
  const images = (doc as ProductDoc | undefined)?.images;
  const first = Array.isArray(images) ? (images.find((img) => (img as { asset?: { _ref?: string } })?.asset?._ref) as { asset?: { _ref?: string } } | undefined) : undefined;
  return first?.asset?._ref;
}

/** Build a Sanity CDN thumbnail URL from an image asset reference (no network). */
export function assetRefToUrl(ref: string | undefined, projectId: string, dataset: string, size = 320): string | undefined {
  if (!ref) return undefined;
  const m = /^image-([a-zA-Z0-9]+)-(\d+x\d+)-([a-z0-9]+)$/.exec(ref);
  if (!m) return undefined;
  return `https://cdn.sanity.io/images/${projectId}/${dataset}/${m[1]}-${m[2]}.${m[3]}?w=${size}&h=${size}&fit=crop&auto=format`;
}

export const AVAILABILITY_LABELS: Record<string, string> = {
  in_stock: 'Til á lager',
  low_stock: 'Fá eintök eftir',
  out_of_stock: 'Uppseld',
  preorder: 'Forpöntun',
};

export interface CatalogItem {
  id: string;
  draftId?: string;
  /** `_rev` of the draft / published document when the list was loaded (publish uses it to refuse stale data). */
  draftRev?: string;
  publishedRev?: string;
  hasPublished: boolean;
  title: string;
  /** False when the Icelandic title is empty (`title` then holds a placeholder). */
  hasTitle: boolean;
  titleEn?: string;
  slug?: string;
  categoryIds: string[];
  categoryNames: string[];
  primaryCategoryId?: string;
  price?: number;
  salePrice?: number;
  onSale?: boolean;
  saleStart?: string;
  saleEnd?: string;
  /** Sale status right now (from the website's own pricing rules). */
  sale: SaleView;
  availability?: string;
  isNew: boolean;
  featured: boolean;
  hidden: boolean;
  publication: PublicationState;
  approval: ApprovalState;
  needsReview: boolean;
  archived: boolean;
  /** On the legal-exclusion list (tier R/U): never published or approved from bulk tools. */
  legalExcluded: boolean;
  imageRef?: string;
  imageCount: number;
  imagesWithAlt: number;
  translationGaps: number;
  updatedAt: string;
}

export function buildCatalogItems(entries: DocEntry[], categoryNames: Map<string, string>, now: Date = new Date()): CatalogItem[] {
  return entries
    .filter((e) => e.type === 'product')
    .map((entry) => {
      const doc = latest(entry) as ProductDoc;
      const categoryIds = (doc.categories ?? []).map((c) => c?._ref?.replace(/^drafts\./, '')).filter((r): r is string => Boolean(r));
      const title = doc.title as { is?: string; en?: string } | undefined;
      const price = typeof doc.price === 'number' ? doc.price : undefined;
      const salePrice = typeof doc.salePrice === 'number' ? doc.salePrice : undefined;
      const slug = doc.slug?.current;
      const saleFields = {
        ...(price !== undefined ? { price } : {}),
        ...(salePrice !== undefined ? { salePrice } : {}),
        ...(typeof doc.onSale === 'boolean' ? { onSale: doc.onSale } : {}),
        ...(typeof doc.saleStart === 'string' ? { saleStart: doc.saleStart } : {}),
        ...(typeof doc.saleEnd === 'string' ? { saleEnd: doc.saleEnd } : {}),
      };
      return {
        id: entry.id,
        draftId: entry.draft?._id,
        draftRev: typeof entry.draft?._rev === 'string' ? entry.draft._rev : undefined,
        publishedRev: typeof entry.published?._rev === 'string' ? entry.published._rev : undefined,
        hasPublished: Boolean(entry.published),
        title: docTitle(doc),
        hasTitle: Boolean(localized(doc.title)),
        titleEn: typeof title?.en === 'string' ? title.en : undefined,
        slug,
        categoryIds,
        categoryNames: categoryIds.map((id) => categoryNames.get(id) ?? 'Óþekktur flokkur'),
        primaryCategoryId: doc.primaryCategory?._ref?.replace(/^drafts\./, ''),
        ...saleFields,
        sale: saleView(saleFields, now),
        availability: typeof doc.availability === 'string' ? doc.availability : undefined,
        isNew: doc.isNew === true,
        featured: doc.featured === true,
        hidden: doc.hidden === true,
        publication: publicationState(entry),
        approval: approvalState(doc),
        needsReview: needsReview(entry),
        archived: Boolean(doc.archived),
        legalExcluded: isLegallyExcluded({ id: entry.id, ...(slug ? { slug } : {}) }),
        imageRef: firstImageRef(doc),
        imageCount: imageCount(doc),
        imagesWithAlt: imagesWithAlt(doc),
        translationGaps: findTranslationGaps(doc).length,
        updatedAt: updatedAt(entry),
      };
    });
}

export type CatalogStatusFilter = 'all' | 'live' | 'review' | 'draft' | 'rejected' | 'archived';

export interface CatalogFilters {
  search?: string;
  /** Exact category (a subcategory, or a top-level category itself). */
  categoryId?: string;
  /** Any of these categories (a top-level category together with its subcategories). */
  categoryScope?: string[];
  status?: CatalogStatusFilter;
  missingTranslation?: boolean;
  missingImage?: boolean;
  /** "Til á lager" */
  inStock?: boolean;
  /** "Uppseldar" */
  soldOut?: boolean;
  /** "Á tilboði" – sale active right now. */
  onSale?: boolean;
  /** "Drög" – has an unpublished draft (new or changed). */
  drafts?: boolean;
  /** "Birtar" – has a published version. */
  published?: boolean;
  /** "Í geymslu" */
  archived?: boolean;
  /** "Faldar" – hidden on the website. */
  hidden?: boolean;
}

/** Lower-case, strip accents and spell out ð/þ/æ so 'hafnad' finds 'Hafnað'. */
export const fold = (s: string) =>
  s
    .toLocaleLowerCase('is')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ð/g, 'd')
    .replace(/þ/g, 'th')
    .replace(/æ/g, 'ae');

export function filterCatalog(items: CatalogItem[], f: CatalogFilters): CatalogItem[] {
  const q = f.search?.trim() ? fold(f.search.trim()) : '';
  return items.filter((item) => {
    if (q && !fold([item.title, item.titleEn ?? '', item.slug ?? '', ...item.categoryNames].join(' ')).includes(q)) return false;
    if (f.categoryId && !item.categoryIds.includes(f.categoryId)) return false;
    if (f.categoryScope?.length && !item.categoryIds.some((c) => f.categoryScope!.includes(c))) return false;
    if (f.missingTranslation && item.translationGaps === 0) return false;
    if (f.missingImage && item.imageCount > 0) return false;
    if (f.inStock && item.availability !== 'in_stock') return false;
    if (f.soldOut && item.availability !== 'out_of_stock') return false;
    if (f.onSale && !item.sale.active) return false;
    if (f.drafts && item.publication === 'published') return false;
    if (f.published && !item.hasPublished) return false;
    if (f.archived && !item.archived) return false;
    if (f.hidden && !item.hidden) return false;
    switch (f.status ?? 'all') {
      case 'live':
        return item.approval === 'approved' && item.publication !== 'draft';
      case 'review':
        return item.needsReview;
      case 'draft':
        return item.publication !== 'published';
      case 'rejected':
        return item.approval === 'rejected';
      case 'archived':
        return item.archived;
      default:
        return true;
    }
  });
}

export function paginate<T>(items: T[], page: number, perPage: number): { items: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / perPage));
  const current = Math.min(Math.max(1, page), pages);
  return { items: items.slice((current - 1) * perPage, current * perPage), page: current, pages };
}

/* -------------------------------------------------------------------------- */
/* Dashboard                                                                   */
/* -------------------------------------------------------------------------- */

export interface AttentionItem {
  id: string;
  type: string;
  title: string;
  reason: string;
  tone: 'caution' | 'critical' | 'primary';
}

export interface DashboardStats {
  categories: number;
  /** General (non-legal) pages. */
  pages: number;
  /** Publication state of a singleton, or null when it does not exist yet. */
  homePage: PublicationState | null;
  siteSettings: PublicationState | null;
  /** Hero scenes and upper tiles of the homepage (draft if any, else published). */
  home: {
    scenes: number;
    scenesWithoutImage: number;
    firstSceneKey?: string;
    tiles: number;
    hiddenTiles: number;
    tilesWithoutImage: number;
  };
  productsLive: number;
  productsTotal: number;
  publishedDocs: number;
  draftDocs: number;
  archived: number;
  needsReview: number;
  missingImages: number;
  missingTranslations: number;
  recentlyEdited: { id: string; type: string; title: string; updatedAt: string; state: PublicationState }[];
  recentlyPublished: { id: string; type: string; title: string; updatedAt: string }[];
  attention: AttentionItem[];
}

export function computeDashboard(rows: SanityDoc[]): DashboardStats {
  const entries = groupDocuments(rows);
  const homeEntry = entries.find((e) => e.type === 'homePage');
  const settingsEntry = entries.find((e) => e.type === 'siteSettings');
  const homeMedia = summarizeHomeMedia(homeEntry ? latest(homeEntry) : undefined);
  const products = entries.filter((e) => e.type === 'product');
  const attention: AttentionItem[] = [];
  let missingImages = 0;
  let missingTranslations = 0;

  for (const e of entries) {
    const doc = latest(e);
    const title = docTitle(doc);
    if (e.type === 'product' && approvalState(doc) !== 'archived' && imageCount(doc) === 0) {
      missingImages += 1;
      attention.push({ id: e.id, type: e.type, title, reason: 'Vantar mynd', tone: 'critical' });
    }
    if (e.type === 'category' && !(doc as { image?: { asset?: unknown } }).image?.asset) {
      missingImages += 1;
      attention.push({ id: e.id, type: e.type, title, reason: 'Flokk vantar mynd', tone: 'caution' });
    }
    const gaps = findTranslationGaps(doc);
    if (gaps.length) {
      missingTranslations += 1;
      const isMissing = gaps.some((g) => g.missing === 'is');
      attention.push({
        id: e.id,
        type: e.type,
        title,
        reason: isMissing ? `Vantar íslensku (${gaps.length})` : `Vantar ensku (${gaps.length})`,
        tone: isMissing ? 'critical' : 'caution',
      });
    }
    if (e.type === 'product' && needsReview(e)) {
      attention.push({ id: e.id, type: e.type, title, reason: 'Þarf yfirferð / samþykki', tone: 'primary' });
    }
  }
  if (homeEntry) {
    if (homeMedia.scenesWithoutImage) {
      attention.push({ id: homeEntry.id, type: 'homePage', title: 'Forsíðumynd', reason: 'Vantar forsíðumynd', tone: 'caution' });
    }
    if (homeMedia.tilesWithoutImage) {
      const n = homeMedia.tilesWithoutImage;
      attention.push({ id: homeEntry.id, type: 'homePage', title: 'Forsíðuflísar', reason: `${n} ${n === 1 ? 'flís' : 'flísar'} án myndar`, tone: 'caution' });
    }
  }

  const byUpdated = [...entries].sort((a, b) => updatedAt(b).localeCompare(updatedAt(a)));
  const publishedSorted = entries
    .filter((e) => e.published)
    .sort((a, b) => (b.published!._updatedAt ?? '').localeCompare(a.published!._updatedAt ?? ''));

  const rank = { critical: 0, caution: 1, primary: 2 } as const;
  return {
    categories: entries.filter((e) => e.type === 'category').length,
    pages: entries.filter((e) => e.type === 'page' && (latest(e) as { isLegal?: boolean }).isLegal !== true).length,
    homePage: homeEntry ? publicationState(homeEntry) : null,
    siteSettings: settingsEntry ? publicationState(settingsEntry) : null,
    home: {
      scenes: homeMedia.scenes.length,
      scenesWithoutImage: homeMedia.scenesWithoutImage,
      ...(homeMedia.scenes[0]?.key ? { firstSceneKey: homeMedia.scenes[0].key } : {}),
      tiles: homeMedia.tileCount,
      hiddenTiles: homeMedia.hiddenTiles,
      tilesWithoutImage: homeMedia.tilesWithoutImage,
    },
    productsLive: products.filter(isLiveProduct).length,
    productsTotal: products.length,
    publishedDocs: entries.filter((e) => e.published).length,
    draftDocs: entries.filter((e) => e.draft).length,
    archived: products.filter((e) => approvalState(latest(e)) === 'archived').length,
    needsReview: products.filter(needsReview).length,
    missingImages,
    missingTranslations,
    recentlyEdited: byUpdated.slice(0, 8).map((e) => ({
      id: e.id,
      type: e.type,
      title: docTitle(latest(e)),
      updatedAt: updatedAt(e),
      state: publicationState(e),
    })),
    recentlyPublished: publishedSorted.slice(0, 6).map((e) => ({
      id: e.id,
      type: e.type,
      title: docTitle(e.published),
      updatedAt: e.published!._updatedAt ?? '',
    })),
    attention: attention.sort((a, b) => rank[a.tone] - rank[b.tone]).slice(0, 30),
  };
}

/* -------------------------------------------------------------------------- */
/* SEO                                                                          */
/* -------------------------------------------------------------------------- */

export const SEO_TITLE_MAX = 60;
export const SEO_DESCRIPTION_MAX = 155;

export interface SeoReport {
  id: string;
  type: string;
  title: string;
  seoTitle: string;
  seoDescription: string;
  usesFallbackTitle: boolean;
  issues: { message: string; tone: 'caution' | 'critical' }[];
}

const SEO_TYPES = new Set(['product', 'category', 'page', 'homePage', 'siteSettings']);

export function seoReport(entry: DocEntry): SeoReport | null {
  if (!SEO_TYPES.has(entry.type)) return null;
  const doc = latest(entry);
  const seo = (doc.seo ?? {}) as { title?: unknown; description?: unknown; noIndex?: boolean; ogImage?: { asset?: unknown } };
  const title = docTitle(doc);
  const seoTitle = localized(seo.title) ?? '';
  const fallbackDescription =
    localized(doc.shortDescription) ?? localized(doc.intro) ?? localized(doc.description) ?? '';
  const seoDescription = localized(seo.description) ?? '';
  const issues: SeoReport['issues'] = [];
  if (!seoDescription && !fallbackDescription) issues.push({ message: 'Vantar lýsingu fyrir leitarvélar', tone: 'critical' });
  else if (!seoDescription) issues.push({ message: 'Engin SEO-lýsing – texti síðunnar er notaður', tone: 'caution' });
  if (seoTitle.length > SEO_TITLE_MAX) issues.push({ message: `SEO-titill er ${seoTitle.length} stafir (mælt með ≤ ${SEO_TITLE_MAX})`, tone: 'caution' });
  if (seoDescription.length > SEO_DESCRIPTION_MAX) {
    issues.push({ message: `SEO-lýsing er ${seoDescription.length} stafir (mælt með ≤ ${SEO_DESCRIPTION_MAX})`, tone: 'caution' });
  }
  if (seo.noIndex) issues.push({ message: 'Falið leitarvélum (noindex)', tone: 'caution' });
  for (const gap of findTranslationGaps({ seo: doc.seo })) {
    issues.push({ message: `${gap.label}: ${gap.missing === 'en' ? 'vantar ensku' : 'vantar íslensku'}`, tone: 'caution' });
  }
  return {
    id: entry.id,
    type: entry.type,
    title,
    seoTitle: seoTitle || title,
    seoDescription: seoDescription || fallbackDescription,
    usesFallbackTitle: !seoTitle,
    issues,
  };
}

/* -------------------------------------------------------------------------- */
/* Formatting                                                                  */
/* -------------------------------------------------------------------------- */

export function formatBytes(bytes: number | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return '–';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

export function formatDate(iso: string | undefined): string {
  if (!iso) return '–';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '–';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} kl. ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function formatIsk(value: number | undefined): string {
  if (typeof value !== 'number') return '–';
  return `${value.toLocaleString('de-DE')} kr.`;
}

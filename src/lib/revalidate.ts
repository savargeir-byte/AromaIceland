/**
 * Which Next.js cache tags a Sanity webhook event invalidates.
 *
 * Every Sanity fetch is tagged with the document types it reads (see
 * sanityFetch in src/lib/content/sanity-provider.ts), so a published change
 * to one type only refreshes the pages that read that type instead of the
 * whole site. Unknown types (for example image asset metadata edited in the
 * media library, which is projected into many queries) refresh everything.
 */
export const TAGGED_TYPES: ReadonlySet<string> = new Set([
  'siteSettings',
  'contactInfo',
  'navigation',
  'footer',
  'homePage',
  'product',
  'category',
  'page',
  'faqItem',
  'announcement',
]);

/**
 * Tags the CMS may revalidate on the D1 deployment (POST /api/cms/revalidate): the same
 * per-type tags the D1 provider puts on its cached reads, plus `d1` (every D1 read) and
 * `media` (media rows, referenced from many types).
 */
export const D1_ALL_TAG = 'd1';
export const CMS_REVALIDATE_TAGS: ReadonlySet<string> = new Set([...TAGGED_TYPES, D1_ALL_TAG, 'media']);

/** Drafts and release versions never reach the public site: nothing to refresh. */
export function isUnpublishedId(id: unknown): boolean {
  return typeof id === 'string' && (id.startsWith('drafts.') || id.startsWith('versions.'));
}

/**
 * Cache tags to refresh when any record of a content type changed. Products are tagged in three
 * groups (listings `product`, menu and related-product links `productLinks`, product pages
 * `productPage` + `product:<slug>`) so one product's change can skip the others; a type-wide change
 * refreshes all three.
 */
export function typeTags(type: string): string[] {
  return type === 'product' ? ['product', 'productLinks', 'productPage'] : [type];
}

export function tagsForWebhook(type: string): string[] {
  return TAGGED_TYPES.has(type) ? typeTags(type) : ['sanity'];
}

/** Label for the webhook key derived from APPROVAL_SIGNING_SECRET (bump to rotate). */
export const DERIVED_WEBHOOK_KEY_LABEL = 'aroma-iceland:sanity-webhook:v1';

/** Strips whitespace and one pair of surrounding quotes (a common copy-paste slip in env dashboards). */
export function normalizeSecret(value: string): string {
  const v = value.trim();
  return /^(['"]).*\1$/.test(v) ? v.slice(1, -1).trim() : v;
}

/**
 * Secrets accepted for the webhook signature, in order:
 *  1. SANITY_REVALIDATE_SECRET.
 *  2. A key derived from APPROVAL_SIGNING_SECRET (HMAC-SHA256 with a fixed label),
 *     so a deployment whose SANITY_REVALIDATE_SECRET drifted from the webhook's can
 *     still be verified with configuration it already has – no new credential.
 *     Rotating APPROVAL_SIGNING_SECRET rotates this key too (and revokes approvals).
 */
export function webhookSecrets(
  env: { SANITY_REVALIDATE_SECRET: string; APPROVAL_SIGNING_SECRET: string },
  derive: (secret: string, label: string) => string,
): string[] {
  const keys: string[] = [];
  const primary = normalizeSecret(env.SANITY_REVALIDATE_SECRET);
  if (primary) keys.push(primary);
  const approval = normalizeSecret(env.APPROVAL_SIGNING_SECRET);
  if (approval.length >= 32) keys.push(derive(approval, DERIVED_WEBHOOK_KEY_LABEL));
  return keys;
}

/**
 * The CMS's own tag vocabulary (AromeIce_CMS worker/content/*: revalidate(c, tags, reason)) and
 * the website cache tags each one refreshes. The data cache is tagged per content TYPE, so a
 * per-record tag (`product:<slug>`) refreshes its type; `redirects` has no Next tag at all, the
 * redirect map lives in Workers KV (src/lib/edge/redirects.ts) and is dropped instead.
 */
export const REDIRECTS_TAG = 'redirects';
const CMS_TAG_MAP: Readonly<Record<string, readonly string[]>> = {
  // Any product may have changed (published, unpublished, renamed, moved): every page that shows one.
  products: ['product', 'productLinks', 'productPage'],
  categories: ['category'],
  navigation: ['navigation', 'footer'],
  pages: ['page', 'homePage'],
  faq: ['faqItem'],
  settings: ['siteSettings', 'contactInfo', 'footer', 'announcement'],
  offers: ['product', 'productPage', 'announcement'],
  media: ['media'],
  // Returns and shipping for product structured data: read only by merchant-listed product pages.
  merchantPolicy: ['merchantPolicy'],
};
const CMS_SLUG_TAG = /^(product|category|page):[A-Za-z0-9_.-]{1,150}$/;

/** True for a tag the website understands: its own (CMS_REVALIDATE_TAGS), a CMS tag or `redirects`. */
export function isAcceptedCmsTag(tag: string): boolean {
  return CMS_REVALIDATE_TAGS.has(tag) || Object.hasOwn(CMS_TAG_MAP, tag) || tag === REDIRECTS_TAG || CMS_SLUG_TAG.test(tag);
}

export interface ResolvedCmsTags {
  /** Next.js cache tags to revalidate (deduplicated). */
  nextTags: string[];
  /** The redirect map changed. */
  redirects: boolean;
}

export function resolveCmsTags(tags: readonly string[]): ResolvedCmsTags {
  const next = new Set<string>();
  let redirects = false;
  for (const tag of tags) {
    if (tag === REDIRECTS_TAG) redirects = true;
    else if (Object.hasOwn(CMS_TAG_MAP, tag)) for (const t of CMS_TAG_MAP[tag]!) next.add(t);
    else if (CMS_REVALIDATE_TAGS.has(tag)) for (const t of typeTags(tag)) next.add(t);
    else {
      const m = CMS_SLUG_TAG.exec(tag);
      if (!m) continue;
      if (m[1] === 'page') next.add(tag === 'page:home' ? 'homePage' : 'page');
      // One product's content: the catalog listings and the product pages that show it (its own and
      // those listing it as related); menus and other product pages stay cached. Sent alone (without
      // `products`) only when the product kept its slug, categories and visibility.
      else if (m[1] === 'product') next.add('product').add(tag);
      else next.add(m[1]!);
    }
  }
  return { nextTags: [...next], redirects };
}

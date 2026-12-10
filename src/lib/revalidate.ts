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

export function tagsForWebhook(type: string): string[] {
  return TAGGED_TYPES.has(type) ? [type] : ['sanity'];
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

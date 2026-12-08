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

/** Drafts and release versions never reach the public site: nothing to refresh. */
export function isUnpublishedId(id: unknown): boolean {
  return typeof id === 'string' && (id.startsWith('drafts.') || id.startsWith('versions.'));
}

export function tagsForWebhook(type: string): string[] {
  return TAGGED_TYPES.has(type) ? [type] : ['sanity'];
}

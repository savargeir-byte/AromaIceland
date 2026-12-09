import { describe, expect, it, vi } from 'vitest';
import { evaluate, parse } from 'groq-js';

/**
 * Authenticated draft preview on NEUTRAL fixtures (no network, never the real dataset).
 * Regression for "the preview shows categories but no products": the product query used
 * the public `approvalStatus == "approved"` filter in draft mode too, so every pending
 * product – and every category that only held pending products – looked empty.
 * The in-memory dataset below is already in the shape the `drafts` perspective returns
 * (draft overlays, ids without the `drafts.` prefix).
 */

type Doc = Record<string, unknown> & { _id: string; _type: string };
const ls = (is: string) => ({ _type: 'localeString', is, en: `${is} (en)` });
const ref = (id: string, key: string) => ({ _type: 'reference', _ref: id, _key: key });
const category = (slug: string): Doc => ({ _id: `cat-${slug}`, _type: 'category', title: ls(slug), slug: { _type: 'slug', current: slug }, order: 1 });
const product = (slug: string, extra: Record<string, unknown> = {}): Doc => ({
  _id: `prod-${slug}`,
  _type: 'product',
  title: ls(`Prófunarvara ${slug}`),
  slug: { _type: 'slug', current: slug },
  price: 1000,
  availability: 'in_stock',
  categories: [ref('cat-flokkur-drog', 'k1')],
  publishedAt: '2027-01-01T00:00:00Z',
  approvalStatus: 'pending',
  ...extra,
});

const dataset: Doc[] = [
  category('flokkur-drog'),
  product('bidur-samthykkis'),
  product('samthykkt', { approvalStatus: 'approved' }),
  product('i-geymslu', { archived: true }),
  product('falin', { hidden: true }),
];

let draftModeOn = false;
const run = async (query: string, params: Record<string, unknown>) => (await evaluate(parse(query), { dataset, params })).get();

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ draftMode: async () => ({ isEnabled: draftModeOn }) }));
vi.mock('@/sanity/client', () => ({
  getSanityClient: () => ({ fetch: run }),
  getSanityPreviewClient: () => {
    if (!draftModeOn) throw new Error('preview client used outside draft mode');
    return { fetch: run };
  },
}));
vi.stubEnv('APPROVAL_SIGNING_SECRET', 'fixture-signing-secret-'.padEnd(48, 'x'));

const { sanityProvider, PRODUCTS_QUERY, PREVIEW_PRODUCTS_QUERY } = await import('@/lib/content/sanity-provider');

const slugs = (rows: { slug: string }[]) => rows.map((r) => r.slug).sort();

describe('draft preview lists pending products (authenticated draft mode only)', () => {
  it('root cause: the public query drops every pending product, the preview query keeps them', async () => {
    expect(slugs((await run(PRODUCTS_QUERY, { locale: 'is' })) as { slug: string }[])).toEqual(['samthykkt']);
    expect(slugs((await run(PREVIEW_PRODUCTS_QUERY, { locale: 'is' })) as { slug: string }[])).toEqual(['bidur-samthykkis', 'samthykkt']);
  });

  it('in draft mode a category holding only pending products is no longer empty; pending products are marked', async () => {
    draftModeOn = true;
    try {
      const products = await sanityProvider.getProducts('is');
      expect(slugs(products)).toEqual(['bidur-samthykkis', 'samthykkt']);
      expect(products.filter((p) => p.categorySlugs.includes('flokkur-drog'))).toHaveLength(2);
      expect(products.find((p) => p.slug === 'bidur-samthykkis')!.previewUnapproved).toBe(true);
      expect(products.find((p) => p.slug === 'samthykkt')!.previewUnapproved).toBeUndefined();
      expect(await sanityProvider.getProduct('is', 'bidur-samthykkis')).not.toBeNull();
      // Archived and hidden products stay out of the preview too.
      expect(await sanityProvider.getProduct('is', 'i-geymslu')).toBeNull();
      expect(await sanityProvider.getProduct('is', 'falin')).toBeNull();
    } finally {
      draftModeOn = false;
    }
  });

  it('without draft mode nothing changes: pending products never reach the public site', async () => {
    // The approved fixture carries no signature, so the signed gate rejects it as well.
    expect(await sanityProvider.getProducts('is')).toEqual([]);
    expect(await sanityProvider.getProduct('is', 'bidur-samthykkis')).toBeNull();
  });
});

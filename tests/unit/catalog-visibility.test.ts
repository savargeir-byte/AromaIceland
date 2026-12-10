import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { evaluate, parse } from 'groq-js';

/**
 * Provider filtering, end to end on NEUTRAL fixtures: the real GROQ queries of the
 * Sanity provider are evaluated with groq-js against an in-memory dataset (no
 * network, never the production dataset), then the catalog rules
 * (withCategoryTree → publicProduct) run on top.
 */

type Doc = Record<string, unknown> & { _id: string; _type: string };
const dataset: Doc[] = [];

vi.mock('server-only', () => ({}));
vi.mock('@/sanity/client', () => ({
  getSanityClient: () => ({
    fetch: async (query: string, params: Record<string, unknown>) => (await evaluate(parse(query), { dataset, params })).get(),
  }),
  getSanityPreviewClient: () => {
    throw new Error('draft preview is not used in this test');
  },
}));

const SECRET = 'fixture-signing-secret-'.padEnd(48, 'x');
vi.stubEnv('APPROVAL_SIGNING_SECRET', SECRET);

const { createApproval } = await import('@/lib/approval/approval');
const { sanityProvider, CATEGORIES_QUERY, PRODUCTS_QUERY, APPROVED_PRODUCT_FILTER, PUBLIC_CATEGORY_FILTER, LINK_PROJECTION, PRODUCT_SHOT_PROJECTION } = await import(
  '@/lib/content/sanity-provider'
);
const { withCategoryTree, publicProduct, primaryCategoryOf, menuCategories } = await import('@/lib/content/category-tree');
const { filterProducts, isOnSale, parseCatalogQuery } = await import('@/lib/catalog');

const NOW = new Date('2027-03-15T12:00:00.000Z');
const PAST = '2027-03-01T00:00:00.000Z';
const FUTURE = '2027-04-01T00:00:00.000Z';

const ref = (id: string, key?: string) => ({ _type: 'reference', _ref: id, ...(key ? { _key: key } : {}) });
const ls = (is: string) => ({ _type: 'localeString', is, en: `${is} (en)` });

function category(slug: string, extra: Record<string, unknown> = {}): Doc {
  return { _id: `cat-${slug}`, _type: 'category', title: ls(slug), slug: { _type: 'slug', current: slug }, order: 1, ...extra };
}

/** An approved product with a VALID server signature over its substantive content. */
function product(slug: string, extra: Record<string, unknown> = {}, opts: { tamper?: Record<string, unknown> } = {}): Doc {
  const doc: Doc = {
    _id: `prod-${slug}`,
    _type: 'product',
    title: ls(`Vara ${slug}`),
    slug: { _type: 'slug', current: slug },
    shortDescription: { _type: 'localeText', is: 'Stutt lýsing', en: 'Short' },
    price: 10000,
    availability: 'in_stock',
    categories: [ref('cat-toys', 'k1')],
    publishedAt: '2027-01-01T00:00:00Z',
    approvalStatus: 'approved',
    ...extra,
  };
  doc.approval = createApproval({ secret: SECRET, documentId: doc._id, documentType: 'product', doc, approvedBy: 'Prófun', now: new Date('2027-01-02T00:00:00Z') });
  return { ...doc, ...opts.tamper };
}

dataset.push(
  category('toys'),
  category('lubes', { order: 2 }),
  category('dildos', { parent: ref('cat-toys') }),
  category('secret', { visible: false }),
  category('under-secret', { parent: ref('cat-secret') }),
  category('old', { archived: true }),
  category('menu-off', { showInMenu: false }),
  product('plain', { categories: [ref('cat-toys', 'a'), ref('cat-secret', 'b')], primaryCategory: ref('cat-secret') }),
  product('primary', { categories: [ref('cat-toys', 'a'), ref('cat-lubes', 'b')], primaryCategory: ref('cat-lubes') }),
  product('only-hidden-cats', { categories: [ref('cat-secret', 'a'), ref('cat-old', 'b')] }),
  product('in-subcategory', { categories: [ref('cat-dildos', 'a')] }),
  product('hidden', { hidden: true }),
  product('archived', { archived: true }),
  product('pending', { approvalStatus: 'pending' }),
  product('tampered', {}, { tamper: { price: 1 } }),
  product('sale-legacy', { salePrice: 8000 }),
  product('sale-window', { salePrice: 7500, onSale: true, saleStart: PAST, saleEnd: FUTURE }),
  product('sale-ended', { salePrice: 8000, onSale: true, saleEnd: PAST }),
  product('sale-scheduled', { salePrice: 8000, onSale: true, saleStart: FUTURE }),
  product('sale-off', { salePrice: 8000, onSale: false }),
  product('sale-too-high', { salePrice: 12000 }),
  product('sold-out', { availability: 'out_of_stock' }),
);

beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
});
afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const site = withCategoryTree(sanityProvider);
const slugs = (list: { slug: string }[]) => list.map((x) => x.slug).sort();

describe('GROQ filters (evaluated on fixtures)', () => {
  it('product filter excludes hidden, archived and unapproved products', () => {
    expect(APPROVED_PRODUCT_FILTER).toContain('hidden != true');
    expect(APPROVED_PRODUCT_FILTER).toContain('archived != true');
    expect(PRODUCTS_QUERY).toContain(APPROVED_PRODUCT_FILTER);
  });

  it('category filter excludes switched-off, archived and under-switched-off categories', async () => {
    expect(CATEGORIES_QUERY).toContain(PUBLIC_CATEGORY_FILTER);
    const cats = await sanityProvider.getCategories('is');
    expect(slugs(cats)).toEqual(['dildos', 'lubes', 'menu-off', 'toys']);
    expect(await sanityProvider.getCategory('is', 'secret')).toBeNull();
    expect(await sanityProvider.getCategory('is', 'under-secret')).toBeNull();
    expect(await sanityProvider.getCategory('is', 'old')).toBeNull();
    expect((await sanityProvider.getCategory('is', 'toys'))?.slug).toBe('toys');
  });

  it('links to hidden products or hidden categories do not resolve', async () => {
    const links = await (
      await evaluate(parse(`[{"kind":"product","product":{"_ref":"prod-hidden"}},{"kind":"category","category":{"_ref":"cat-secret"}},{"kind":"category","category":{"_ref":"cat-toys"}}][]${LINK_PROJECTION}`), { dataset })
    ).get();
    const resolved = (links as { productSlug?: string | null; categorySlug?: string | null }[]).map((l) => l.productSlug ?? l.categorySlug ?? null);
    expect(resolved).toEqual([null, null, 'toys']);
  });

  it('a bento tile shows a product photograph only for an approved, visible product', async () => {
    const tiles = ['hidden', 'archived', 'pending', 'plain'].map((slug) => ({ productShot: { product: { _ref: `prod-${slug}` }, position: 'left' } }));
    const shots = await (await evaluate(parse(`${JSON.stringify(tiles)}[]{ "product": ${PRODUCT_SHOT_PROJECTION} }.product`), { dataset })).get();
    expect((shots as unknown[]).map((s) => s !== null)).toEqual([false, false, false, true]);
    expect((shots as { frame: string; position: string }[])[3]).toMatchObject({ frame: 'plate', position: 'left' });
  });
});

describe('public catalog (provider + catalog rules)', () => {
  it('lists only approved, signed, visible, non-archived products', async () => {
    const products = await site.getProducts('is');
    const listed = slugs(products);
    for (const gone of ['hidden', 'archived', 'pending', 'tampered']) expect(listed).not.toContain(gone);
    expect(listed).toEqual(
      ['in-subcategory', 'only-hidden-cats', 'plain', 'primary', 'sale-ended', 'sale-legacy', 'sale-off', 'sale-scheduled', 'sale-too-high', 'sale-window', 'sold-out'].sort(),
    );
    expect(await site.getProduct('is', 'hidden')).toBeNull();
    expect(await site.getProduct('is', 'archived')).toBeNull();
  });

  it('a product never appears under a hidden or archived category', async () => {
    const products = await site.getProducts('is');
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    expect(bySlug.get('plain')!.categorySlugs).toEqual(['toys']);
    // Its primary category was hidden, so the breadcrumb falls back to the first visible one.
    expect(bySlug.get('plain')!.primaryCategorySlug).toBeUndefined();
    expect(bySlug.get('only-hidden-cats')!.categorySlugs).toEqual([]);
    // Subcategory products still belong to their (visible) parent.
    expect(bySlug.get('in-subcategory')!.categorySlugs).toEqual(['dildos', 'toys']);
    const q = parseCatalogQuery(new URLSearchParams('category=secret'));
    expect(filterProducts(products, q)).toEqual([]);
  });

  it('resolves the primary category for breadcrumbs', async () => {
    const [p, cats] = await Promise.all([site.getProduct('is', 'primary'), site.getCategories('is')]);
    expect(p!.primaryCategorySlug).toBe('lubes');
    expect(primaryCategoryOf(p!, cats)?.slug).toBe('lubes');
    const plain = (await site.getProduct('is', 'plain'))!;
    expect(primaryCategoryOf(plain, cats)?.slug).toBe('toys');
  });

  it('keeps salePrice only for ACTIVE sales; offers are exactly those products', async () => {
    const products = await site.getProducts('is');
    const offers = slugs(products.filter(isOnSale));
    expect(offers).toEqual(['sale-legacy', 'sale-window']);
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    expect(bySlug.get('sale-window')!.salePrice).toBe(7500);
    for (const s of ['sale-ended', 'sale-scheduled', 'sale-off', 'sale-too-high']) expect(bySlug.get(s)!.salePrice, s).toBeUndefined();
    const onSaleFilter = filterProducts(products, parseCatalogQuery(new URLSearchParams('sale=1')));
    expect(slugs(onSaleFilter)).toEqual(offers);
  });

  it('an ended sale disappears at saleEnd without any data change (next render)', async () => {
    vi.setSystemTime(new Date(FUTURE));
    try {
      const products = await site.getProducts('is');
      expect(slugs(products.filter(isOnSale))).toEqual(['sale-legacy', 'sale-scheduled']);
    } finally {
      vi.setSystemTime(NOW);
    }
  });

  it('availability filter: in stock vs sold out ("Uppseld")', async () => {
    const products = await site.getProducts('is');
    const soldOut = filterProducts(products, parseCatalogQuery(new URLSearchParams('availability=out_of_stock')));
    expect(slugs(soldOut)).toEqual(['sold-out']);
    const inStock = filterProducts(products, parseCatalogQuery(new URLSearchParams('availability=in_stock')));
    expect(inStock.some((p) => p.availability === 'out_of_stock')).toBe(false);
    expect(inStock).toHaveLength(products.length - 1);
    expect(parseCatalogQuery(new URLSearchParams('availability=bogus')).availability).toBe('all');
  });

  it('menus and filters never list switched-off categories', async () => {
    const cats = await site.getCategories('is');
    expect(slugs(menuCategories(cats))).toEqual(['dildos', 'lubes', 'toys']);
  });
});

describe('publicProduct (pure)', () => {
  const base = {
    id: 'x',
    slug: 'x',
    title: 'X',
    shortDescription: '',
    description: [],
    price: 10000,
    salePrice: 8000,
    availability: 'in_stock' as const,
    categorySlugs: ['a', 'b'],
    primaryCategorySlug: 'b',
    images: [],
    featured: false,
    isNew: false,
    publishedAt: '',
    isDemo: false,
    seo: {},
  };
  it('does not mutate its input', () => {
    const copy = structuredClone(base);
    publicProduct(base, new Set(['a']), NOW);
    expect(base).toEqual(copy);
  });
  it('drops the primary category when it is no longer visible, keeps it otherwise', () => {
    expect(publicProduct(base, new Set(['a']), NOW).primaryCategorySlug).toBeUndefined();
    expect(publicProduct(base, new Set(['a', 'b']), NOW).primaryCategorySlug).toBe('b');
  });
  it('applies the sale window at the given time', () => {
    const p = { ...base, saleEnd: '2027-03-15T12:00:00.000Z' };
    expect(publicProduct(p, new Set(), new Date('2027-03-15T11:59:59.999Z')).salePrice).toBe(8000);
    expect(publicProduct(p, new Set(), new Date('2027-03-15T12:00:00.000Z')).salePrice).toBeUndefined();
  });
});

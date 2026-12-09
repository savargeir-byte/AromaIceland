import { describe, expect, it } from 'vitest';
import { approvedCategories, approvedProducts } from '@/data/catalog/approved';
import { localProvider } from '@/lib/content/local-provider';
import { withCategoryTree } from '@/lib/content/category-tree';
import { isOnSale } from '@/lib/catalog';
import { excludedProducts } from '../../scripts/migration/aroma/catalog-review';
import offers from '../../content-import/inventory/offers.json';
import review from '../../content-import/inventory/catalog-review.json';
import register from '../../content-import/inventory/source-register.json';
import oldCats from '../../content-import/inventory/old-site-categories.json';
import redirects from '../../content-import/redirects.json';
import { buildSeedDocuments, type SanityDoc } from '../../scripts/sanity/build-seed';
import { planOffers } from '../../scripts/sanity/import-offers';

/**
 * Restored "Offers" (old site /poppers-pack): only approved products with a
 * verified offer price, never the medicines or poppers the old page mixed in.
 */
describe('restored offers', () => {
  const bySlug = new Map(approvedProducts.map((p) => [p.slug, p]));

  it('every verified offer is an approved product with the source regular and offer price', () => {
    expect(offers.items).toHaveLength(7);
    for (const o of offers.items) {
      const p = bySlug.get(o.slug);
      expect(p, o.slug).toBeTruthy();
      expect(p!.price).toBe(o.regularPriceIsk);
      expect(p!.salePrice).toBe(o.salePriceIsk);
      expect(p!.categories).toContain('tilbod');
    }
  });

  it('the offers category holds exactly the on-sale products', () => {
    expect(approvedCategories.map((c) => c.slug)).toEqual(['kynlifstaeki', 'sleipiefni', 'tilbod', 'fyrir-hana']);
    const inCategory = approvedProducts.filter((p) => p.categories.includes('tilbod')).map((p) => p.slug).sort();
    const onSale = approvedProducts.filter((p) => isOnSale(p)).map((p) => p.slug).sort();
    expect(inCategory).toEqual(onSale);
    expect(inCategory).toEqual(offers.items.map((o) => o.slug).sort());
  });

  it('no excluded (tier R/U) record is published, as a product or an offer', () => {
    const excluded = new Set(excludedProducts.map((e) => e.slug));
    for (const p of approvedProducts) expect(excluded.has(p.slug), p.slug).toBe(false);
    for (const o of offers.items) expect(excluded.has(o.slug), o.slug).toBe(false);
  });

  it('the homepage offers section and the menu link render in both languages', async () => {
    for (const locale of ['is', 'en'] as const) {
      const home = await localProvider.getHomePage(locale);
      const section = home.sections.find((s) => s.type === 'offers');
      expect(section?.visible).toBe(true);
      // The menu's "Offers" entry is the automatic offers page (every product with an ACTIVE sale);
      // the "tilbod" category stays available as an ordinary, editor-managed category.
      const nav = await withCategoryTree(localProvider).getNavigation(locale);
      expect(nav.main.find((i) => i.label === (locale === 'is' ? 'Tilboð' : 'Offers'))?.href).toEqual({ pathname: '/offers' });
      expect(section?.cta?.href).toEqual({ pathname: '/offers' });
      const cat = await localProvider.getCategory(locale, 'tilbod');
      expect(cat?.title).toBe(locale === 'is' ? 'Tilboð' : 'Offers');
      expect(cat?.heroImage?.url).toMatch(/\/media\/original\//);
    }
  });

  it('old Offers URLs redirect to the offers category', () => {
    const map = new Map(redirects.map((r: { source: string; destination: string }) => [r.source, r.destination]));
    expect(map.get('/poppers-pack')).toBe('/en/categories/tilbod');
    expect(map.get('/is/poppers-pack')).toBe('/is/flokkar/tilbod');
  });
});

describe('catalog reconciliation (112 source records)', () => {
  it('every source product is classified exactly once and only tier A is published', () => {
    expect(register.products).toHaveLength(112);
    expect(review.counts).toEqual({ total: 112, A: 40, R: 14, U: 58 });
    const tiers = register.products.reduce<Record<string, number>>((n, p) => ({ ...n, [p.tier]: (n[p.tier] ?? 0) + 1 }), {});
    expect(tiers).toEqual({ A: 40, R: 14, U: 58 });
    expect(approvedProducts).toHaveLength(40);
    expect(review.pending.length + review.excluded.length).toBe(112);
  });

  it('every product on the old category pages is a known source record; restricted pages publish nothing', () => {
    const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const tierOf = new Map(register.products.map((p) => [norm(decodeURIComponent(p.url.split('/product-page/')[1]!)), p.tier]));
    const published = new Set(approvedProducts.map((p) => norm(p.slug)));
    for (const c of oldCats.categories) {
      for (const s of c.products) expect(tierOf.has(s), `${c.path} ${s}`).toBe(true);
      if (c.path === '/services-8' || c.path === '/services-8-2') for (const s of c.products) expect(published.has(s), s).toBe(false);
    }
  });
});

describe('Sanity offers import plan (never overwrites owner edits)', () => {
  const seed = new Map(buildSeedDocuments().documents.map((d) => [d._id, d]));
  const product = (slug: string, extra: Record<string, unknown>) => ({ _id: `product-${slug}`, _type: 'product', _rev: 'r1', categories: [{ _ref: 'category-kynlifstaeki', _key: 'k' }], ...extra });

  it('restores prices and the category only where the owner has not repriced', () => {
    const live = new Map<string, SanityDoc>([
      ['product-mr-rabbit', product('mr-rabbit', { price: 6400 })],
      ['product-dildo', product('dildo', { price: 9990 })],
      ['product-double-dildo', product('double-dildo', { price: 9000, salePrice: 7650, categories: [{ _ref: 'category-tilbod', _key: 'category-tilbod' }] })],
    ]);
    const { creates, plans } = planOffers(live, seed);
    expect(creates.map((d) => d._id)).toEqual(['category-tilbod']);
    const plan = (id: string) => plans.find((p) => p.id === id)!;
    expect(plan('product-mr-rabbit').ops.map((o) => (o.kind === 'insert' ? `insert ${o.value._key}` : `${o.kind} ${o.path}`))).toEqual([
      'set price',
      'set salePrice',
      'insert category-tilbod',
    ]);
    expect(plan('product-dildo').skipped).toMatch(/edited by the owner/);
    expect(plan('product-double-dildo').ops).toEqual([]);
    expect(plan('homePage').skipped).toBe('not in dataset');
  });

  it('adds the homepage section and menu item once, after their seed neighbours', () => {
    const home = { ...seed.get('homePage')!, _rev: 'r', sections: (seed.get('homePage')!.sections as { _key: string }[]).filter((s) => s._key !== 'offers') };
    const nav = { ...seed.get('navigation')!, _rev: 'r', main: (seed.get('navigation')!.main as { _key: string }[]).filter((s) => s._key !== 'Offers') };
    const { plans } = planOffers(new Map([['homePage', home], ['navigation', nav], ['category-tilbod', seed.get('category-tilbod')!]]), seed);
    expect(plans.find((p) => p.id === 'homePage')!.ops).toMatchObject([{ kind: 'insert', after: 'sections[_key=="categories"]' }]);
    expect(plans.find((p) => p.id === 'navigation')!.ops).toMatchObject([{ kind: 'insert', after: 'main[_key=="Categories"]' }]);
    const again = planOffers(new Map([['homePage', seed.get('homePage')!], ['navigation', seed.get('navigation')!]]), seed);
    expect(again.plans.find((p) => p.id === 'homePage')!.ops).toEqual([]);
    expect(again.plans.find((p) => p.id === 'navigation')!.ops).toEqual([]);
  });
});

describe('menu highlight', () => {
  it('the "Offers" link is active on the offers page; category pages highlight the Categories dropdown', async () => {
    const { activeNavIndex } = await import('@/components/layout/desktop-nav');
    const { main } = await withCategoryTree(localProvider).getNavigation('is');
    const idx = (label: string) => main.findIndex((i) => i.label === label);
    expect(activeNavIndex(main, '/offers')).toBe(idx('Tilboð'));
    expect(activeNavIndex(main, '/categories/[slug]', 'tilbod')).toBe(idx('Flokkar'));
    expect(activeNavIndex(main, '/categories/[slug]', 'sleipiefni')).toBe(idx('Flokkar'));
    expect(activeNavIndex(main, '/products/[slug]', 'mr-rabbit')).toBe(main.findIndex((i) => i.href.pathname === '/products'));
  });
});

describe('menu highlight on prerendered localized routes', () => {
  it('also matches the internal path that usePathname returns while prerendering', async () => {
    const { activeNavIndex } = await import('@/components/layout/desktop-nav');
    const { main } = await withCategoryTree(localProvider).getNavigation('is');
    expect(activeNavIndex(main, '/offers')).toBe(main.findIndex((i) => i.label === 'Tilboð'));
    expect(activeNavIndex(main, '/categories/kynlifstaeki')).toBe(main.findIndex((i) => i.label === 'Flokkar'));
    expect(activeNavIndex(main, '/products/mr-rabbit')).toBe(main.findIndex((i) => i.href.pathname === '/products'));
  });
});

/** Wix store collection "For Her": restored with its approved products only. */
describe('restored "For Her" category', () => {
  it('lists exactly the approved products of the Wix collection, in both menus', async () => {
    expect(approvedCategories.map((c) => c.slug)).toContain('fyrir-hana');
    expect(approvedProducts.filter((p) => p.categories.includes('fyrir-hana')).map((p) => p.slug).sort()).toEqual(['mr-rabbit', 'satisfyer-pret-a-porter']);
    // The Wix collection's prescription medicine stays excluded.
    expect(excludedProducts.map((p) => p.slug)).toContain('lovegra-100-for-woman');
    for (const [locale, label] of [['is', 'Fyrir hana'], ['en', 'For Her']] as const) {
      const { main } = await withCategoryTree(localProvider).getNavigation(locale);
      expect(main.flatMap((i) => i.children ?? []).map((c) => c.label)).toContain(label);
    }
  });
});

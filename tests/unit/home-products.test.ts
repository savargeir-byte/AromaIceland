import { describe, expect, it } from 'vitest';
import { localProvider } from '@/lib/content/local-provider';
import { isOnSale } from '@/lib/catalog';
import { pickSectionProducts } from '@/lib/home-products';
import { HOME_PAGE_QUERY, mapHomeSection } from '@/lib/content/sanity-provider';
import { homeSection as homeSectionSchema } from '@/sanity/schemaTypes/objects/home';
import { buildSeedDocuments } from '../../scripts/sanity/build-seed';

/**
 * Product-first homepage (owner, 2026-12-10): categories, offers, best sellers,
 * new arrivals, then delivery and service. Each product section either follows its
 * automatic rule or lists the products the owner picked in Studio.
 */
describe('homepage product sections', () => {
  it('the homepage order is product-first and has no full-width lifestyle banner', async () => {
    const home = await localProvider.getHomePage('is');
    const visible = home.sections.filter((s) => s.visible).map((s) => s.key);
    expect(visible).toEqual(['discover', 'offers', 'featured', 'new', 'delivery', 'service']);
    expect(home.sections.some((s) => s.type === 'imageBand' && s.visible)).toBe(false);
    const featured = home.sections.find((s) => s.key === 'featured')!;
    const fresh = home.sections.find((s) => s.key === 'new')!;
    expect([featured.type, featured.title]).toEqual(['featuredProducts', 'Mest seldu vörurnar']);
    expect([fresh.type, fresh.title]).toEqual(['newArrivals', 'Nýjar vörur']);
    const en = await localProvider.getHomePage('en');
    expect(en.sections.find((s) => s.key === 'featured')?.title).toBe('Best Sellers');
    expect(en.sections.find((s) => s.key === 'new')?.title).toBe('New Arrivals');
  });

  it('automatic rules: featured, on sale, newest first, without repeating an earlier section', async () => {
    const products = await localProvider.getProducts('is');
    const shown = new Set<string>();
    const offers = pickSectionProducts({ type: 'offers', limit: 8 }, products, shown);
    expect(offers.length).toBeGreaterThan(0);
    expect(offers.every(isOnSale)).toBe(true);
    offers.forEach((p) => shown.add(p.id));
    const best = pickSectionProducts({ type: 'featuredProducts', limit: 8 }, products, shown);
    expect(best.length).toBeGreaterThan(0);
    expect(best.every((p) => p.featured && !shown.has(p.id))).toBe(true);
    best.forEach((p) => shown.add(p.id));
    const fresh = pickSectionProducts({ type: 'newArrivals', limit: 8 }, products, shown);
    // Never empty: "new" products first, then the most recently published others.
    expect(fresh).toHaveLength(8);
    expect(fresh.some((p) => shown.has(p.id))).toBe(false);
    const firstOld = fresh.findIndex((p) => !p.isNew);
    expect(firstOld === -1 || fresh.slice(firstOld).every((p) => !p.isNew)).toBe(true);
    const rest = fresh.slice(Math.max(firstOld, 0));
    expect(rest.map((p) => p.publishedAt)).toEqual([...rest.map((p) => p.publishedAt)].sort().reverse());
  });

  it('owner picks keep their order and limit, skip unpublished slugs, and offers only list active sales', async () => {
    const products = await localProvider.getProducts('is');
    const [a, b, c] = products.filter((p) => !isOnSale(p));
    const sale = products.find(isOnSale)!;
    const picked = pickSectionProducts({ type: 'featuredProducts', limit: 2, productSlugs: [b!.slug, 'not-published', a!.slug, b!.slug, c!.slug] }, products, new Set([a!.id]));
    expect(picked.map((p) => p.slug)).toEqual([b!.slug, a!.slug]);
    const offers = pickSectionProducts({ type: 'offers', limit: 8, productSlugs: [a!.slug, sale.slug] }, products, new Set());
    expect(offers.map((p) => p.slug)).toEqual([sale.slug]);
  });
});

describe('product picks in Sanity', () => {
  type Field = { name: string; type: string; hidden?: (ctx: { parent: unknown }) => boolean; of?: { type: string; to?: { type: string }[]; options?: { filter?: string; disableNew?: boolean } }[] };
  const field = (homeSectionSchema as unknown as { fields: Field[] }).fields.find((f) => f.name === 'products')!;

  it('homeSection.products references existing website products and only shows on product sections', () => {
    expect(field.type).toBe('array');
    expect(field.of?.[0]?.to?.[0]?.type).toBe('product');
    expect(field.of?.[0]?.options).toMatchObject({ disableNew: true, filter: 'archived != true && hidden != true' });
    for (const type of ['featuredProducts', 'newArrivals', 'offers']) expect(field.hidden!({ parent: { type } })).toBe(false);
    for (const type of ['bento', 'delivery', 'faq', 'imageBand']) expect(field.hidden!({ parent: { type } })).toBe(true);
  });

  it('the query projects slugs and the mapper drops dangling references', () => {
    expect(HOME_PAGE_QUERY).toContain('"productSlugs": products[]->slug.current');
    const s = mapHomeSection({ _key: 'k', type: 'featuredProducts', title: 'Mest seldu vörurnar', productSlugs: ['top-socks', null, ''] });
    expect(s?.productSlugs).toEqual(['top-socks']);
    expect(mapHomeSection({ _key: 'k', type: 'featuredProducts', title: 'Mest seldu vörurnar' })?.productSlugs).toBeUndefined();
  });

  it('the seed writes the repo section order and no product picks (automatic rule)', () => {
    const home = buildSeedDocuments().documents.find((d) => d._id === 'homePage') as unknown as { sections: { type: string; visible: boolean; products?: unknown }[] };
    expect(home.sections.filter((s) => s.visible).map((s) => s.type).slice(0, 6)).toEqual(['bento', 'offers', 'featuredProducts', 'newArrivals', 'delivery', 'customerService']);
    expect(home.sections.every((s) => s.products === undefined)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import {
  effectivePrice,
  filterProducts,
  normalizeForSearch,
  paginate,
  parseCatalogQuery,
  queryCatalog,
  searchDocuments,
  sortProducts,
} from '@/lib/catalog';
import { demoProducts } from '@/data/demo/catalog';
import { toProduct } from '@/lib/content/local-provider';
import type { SearchDocument } from '@/lib/content/types';

// Catalog logic is tested against the fixed demonstration catalog, independent of the live product list.
const productsIs = demoProducts.map((p) => toProduct(p, 'is'));

describe('parseCatalogQuery', () => {
  it('uses safe defaults for missing / invalid params', () => {
    const q = parseCatalogQuery(new URLSearchParams('sort=evil&page=-3&category=../etc&min=abc'));
    expect(q).toMatchObject({ sort: 'featured', page: 1, category: undefined, minPrice: undefined, availability: 'all', onSale: false });
  });
  it('parses valid params from URLSearchParams and records', () => {
    expect(parseCatalogQuery(new URLSearchParams('sort=price-asc&page=2&category=kerti&min=1000&max=9000&sale=1&availability=in_stock'))).toEqual({
      sort: 'price-asc',
      page: 2,
      category: 'kerti',
      minPrice: 1000,
      maxPrice: 9000,
      onSale: true,
      availability: 'in_stock',
    });
    expect(parseCatalogQuery({ sort: ['name', 'x'], page: '3' })).toMatchObject({ sort: 'name', page: 3 });
  });
});

describe('filter / sort / paginate', () => {
  it('filters by category', () => {
    const r = filterProducts(productsIs, { sort: 'featured', page: 1, category: 'kerti' });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((p) => p.categorySlugs.includes('kerti'))).toBe(true);
  });
  it('filters available + on sale + price range on the effective price', () => {
    const avail = filterProducts(productsIs, { sort: 'featured', page: 1, availability: 'in_stock' });
    expect(avail.some((p) => p.availability === 'out_of_stock')).toBe(false);
    const sale = filterProducts(productsIs, { sort: 'featured', page: 1, onSale: true });
    expect(sale.length).toBeGreaterThan(0);
    expect(sale.every((p) => p.salePrice !== undefined && p.salePrice < p.price)).toBe(true);
    const range = filterProducts(productsIs, { sort: 'featured', page: 1, minPrice: 5000, maxPrice: 6000 });
    expect(range.every((p) => effectivePrice(p) >= 5000 && effectivePrice(p) <= 6000)).toBe(true);
  });
  it('sorts by price ascending/descending and by Icelandic name', () => {
    const asc = sortProducts(productsIs, 'price-asc', 'is').map(effectivePrice);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = sortProducts(productsIs, 'price-desc', 'is').map(effectivePrice);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    const names = sortProducts(productsIs, 'name', 'is').map((p) => p.title);
    expect(names).toEqual([...names].sort(new Intl.Collator('is').compare));
  });
  it('sorts newest first', () => {
    const dates = sortProducts(productsIs, 'newest', 'is').map((p) => p.publishedAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });
  it('paginates and clamps page numbers', () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    expect(paginate(items, 1, 9)).toMatchObject({ page: 1, totalPages: 3, total: 20, items: items.slice(0, 9) });
    expect(paginate(items, 99, 9)).toMatchObject({ page: 3, items: [18, 19] });
    expect(paginate([], 5, 9)).toMatchObject({ page: 1, totalPages: 1, items: [] });
  });
  it('queryCatalog combines everything', () => {
    const r = queryCatalog(productsIs, { sort: 'price-asc', page: 1 }, 'is');
    expect(r.items.length).toBeLessThanOrEqual(9);
    expect(r.total).toBe(productsIs.length);
  });
});

describe('search', () => {
  it('normalises Icelandic characters', () => {
    expect(normalizeForSearch('Hördúkur ÞÆÐ')).toBe('hordukur thaed');
  });
  it('finds products with or without accents and ranks title matches first', () => {
    const docs: SearchDocument[] = productsIs.map((p) => ({
      kind: 'product',
      id: p.id,
      title: p.title,
      text: p.shortDescription,
      href: { pathname: '/products/[slug]', params: { slug: p.slug } },
    }));
    expect(searchDocuments(docs, 'hordukur')[0]?.title).toBe('Hördúkur Lín');
    expect(searchDocuments(docs, 'Hördúkur')[0]?.title).toBe('Hördúkur Lín');
    expect(searchDocuments(docs, 'kerti').length).toBeGreaterThan(0);
    expect(searchDocuments(docs, 'x')).toEqual([]);
    expect(searchDocuments(docs, 'zzzzzz')).toEqual([]);
  });
});

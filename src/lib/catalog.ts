import type { Product, SearchDocument } from '@/lib/content/types';

export const SORT_OPTIONS = ['featured', 'newest', 'price-asc', 'price-desc', 'name'] as const;
export type SortOption = (typeof SORT_OPTIONS)[number];
export const PAGE_SIZE = 9;

export interface CatalogQuery {
  category?: string;
  /** 'in_stock' = can be ordered (anything but sold out); 'out_of_stock' = sold out ("Uppseld"). */
  availability?: AvailabilityFilter;
  onSale?: boolean;
  minPrice?: number;
  maxPrice?: number;
  sort: SortOption;
  page: number;
}

export const AVAILABILITY_FILTERS = ['all', 'in_stock', 'out_of_stock'] as const;
export type AvailabilityFilter = (typeof AVAILABILITY_FILTERS)[number];

/**
 * Products reaching the UI carry `salePrice` only while their sale is active
 * (publicProduct in src/lib/content/category-tree.ts), so these helpers need no clock.
 */
export const effectivePrice = (p: Pick<Product, 'price' | 'salePrice'>) =>
  p.salePrice !== undefined && p.salePrice < p.price ? p.salePrice : p.price;

export const isOnSale = (p: Pick<Product, 'price' | 'salePrice'>) =>
  p.salePrice !== undefined && p.salePrice < p.price;

export const isSoldOut = (p: Pick<Product, 'availability'>) => p.availability === 'out_of_stock';

/** Parse URL search params defensively; any invalid value falls back to a default. */
export function parseCatalogQuery(params: URLSearchParams | Record<string, string | string[] | undefined>): CatalogQuery {
  const get = (k: string): string | undefined => {
    if (params instanceof URLSearchParams) return params.get(k) ?? undefined;
    const v = params[k];
    return Array.isArray(v) ? v[0] : v;
  };
  const int = (v: string | undefined) => {
    if (!v || !/^\d{1,9}$/.test(v)) return undefined;
    return Number.parseInt(v, 10);
  };
  const sortRaw = get('sort');
  const sort = (SORT_OPTIONS as readonly string[]).includes(sortRaw ?? '') ? (sortRaw as SortOption) : 'featured';
  const category = get('category');
  return {
    category: category && /^[a-z0-9-]{1,80}$/.test(category) ? category : undefined,
    availability: (AVAILABILITY_FILTERS as readonly string[]).includes(get('availability') ?? '') ? (get('availability') as AvailabilityFilter) : 'all',
    onSale: get('sale') === '1',
    minPrice: int(get('min')),
    maxPrice: int(get('max')),
    sort,
    page: Math.max(1, int(get('page')) ?? 1),
  };
}

export function filterProducts(products: Product[], q: CatalogQuery): Product[] {
  return products.filter((p) => {
    if (q.category && !p.categorySlugs.includes(q.category)) return false;
    if (q.availability === 'in_stock' && isSoldOut(p)) return false;
    if (q.availability === 'out_of_stock' && !isSoldOut(p)) return false;
    if (q.onSale && !isOnSale(p)) return false;
    const price = effectivePrice(p);
    if (q.minPrice !== undefined && price < q.minPrice) return false;
    if (q.maxPrice !== undefined && price > q.maxPrice) return false;
    return true;
  });
}

export function sortProducts(products: Product[], sort: SortOption, locale: string): Product[] {
  const collator = new Intl.Collator(locale === 'is' ? 'is' : 'en');
  const list = [...products];
  switch (sort) {
    case 'price-asc':
      return list.sort((a, b) => effectivePrice(a) - effectivePrice(b) || collator.compare(a.title, b.title));
    case 'price-desc':
      return list.sort((a, b) => effectivePrice(b) - effectivePrice(a) || collator.compare(a.title, b.title));
    case 'newest':
      return list.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
    case 'name':
      return list.sort((a, b) => collator.compare(a.title, b.title));
    case 'featured':
    default:
      return list.sort(
        (a, b) =>
          Number(b.featured) - Number(a.featured) ||
          Number(b.isNew) - Number(a.isNew) ||
          b.publishedAt.localeCompare(a.publishedAt),
      );
  }
}

export function paginate<T>(items: T[], page: number, pageSize = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  return {
    items: items.slice((current - 1) * pageSize, current * pageSize),
    page: current,
    totalPages,
    total: items.length,
  };
}

export function queryCatalog(products: Product[], q: CatalogQuery, locale: string) {
  return paginate(sortProducts(filterProducts(products, q), q.sort, locale), q.page);
}

/** Lowercase + strip diacritics so "hordukur" finds "Hördúkur"; þ/ð/æ map to th/d/ae. */
export function normalizeForSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/þ/g, 'th')
    .replace(/ð/g, 'd')
    .replace(/æ/g, 'ae')
    .replace(/ö/g, 'o')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Simple ranked search over a small static index (titles weigh more than body text). */
export function searchDocuments(docs: SearchDocument[], query: string, limit = 50): SearchDocument[] {
  const terms = normalizeForSearch(query).split(' ').filter((t) => t.length >= 2);
  if (terms.length === 0) return [];
  const scored = docs
    .map((doc) => {
      const title = normalizeForSearch(doc.title);
      const text = normalizeForSearch(doc.text);
      let score = 0;
      for (const term of terms) {
        if (title.includes(term)) score += title.startsWith(term) ? 6 : 4;
        else if (text.includes(term)) score += 1;
        else return { doc, score: 0 };
      }
      if (doc.kind === 'product') score += 0.5;
      return { doc, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((r) => r.doc);
}

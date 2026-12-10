import type { HomeSection, Product } from '@/lib/content/types';
import { isOnSale } from '@/lib/catalog';

/**
 * Products for a product section. Owner-picked products (`productSlugs`) are shown in
 * the owner's order; they can only be products already published on the website, since
 * `products` holds nothing else (and an offers section only those on sale). Without a
 * pick the section's automatic rule applies, and a product an earlier section already
 * showed is not repeated. New arrivals list products marked "new" first, then the most
 * recently published others, so the section never ends up empty.
 */
export function pickSectionProducts(s: Pick<HomeSection, 'type' | 'limit' | 'productSlugs'>, products: Product[], shown: ReadonlySet<string>): Product[] {
  const limit = s.limit ?? 4;
  if (s.productSlugs?.length) {
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    // An offers section never lists a product whose sale is not active right now.
    const eligible = (p: Product) => s.type !== 'offers' || isOnSale(p);
    return [...new Set(s.productSlugs)].flatMap((slug) => bySlug.get(slug) ?? []).filter(eligible).slice(0, limit);
  }
  const pool =
    s.type === 'featuredProducts'
      ? products.filter((p) => p.featured)
      : s.type === 'offers'
        ? products.filter(isOnSale)
        : [...products].sort((a, b) => Number(b.isNew) - Number(a.isNew) || b.publishedAt.localeCompare(a.publishedAt));
  return pool.filter((p) => !shown.has(p.id)).slice(0, limit);
}

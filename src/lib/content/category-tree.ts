import type { Category, ContentProvider, NavItem, Product } from './types';

/**
 * Category hierarchy helpers. Categories are flat records with an optional
 * `parentSlug`; everything that shows categories (menus, filters, home tiles,
 * category pages) derives the tree from that one list, so a category created,
 * moved, hidden or archived in the Studio needs no code change.
 */

export interface CategoryNode extends Category {
  children: CategoryNode[];
}

const byOrder = (a: Category, b: Category) => a.order - b.order || a.title.localeCompare(b.title);

/** Categories shown in menus and filters: not hidden, and (for subcategories) under a shown parent. */
export function menuCategories(categories: Category[]): Category[] {
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const shown = (c: Category, depth = 0): boolean => {
    if (c.showInMenu === false || depth > 8) return false;
    if (!c.parentSlug) return true;
    const parent = bySlug.get(c.parentSlug);
    // A subcategory whose parent is missing (archived/unpublished) is listed at the top level.
    return parent ? shown(parent, depth + 1) : true;
  };
  return categories.filter((c) => shown(c));
}

/** Two-level tree (parent → subcategories), each level in editor order. */
export function categoryTree(categories: Category[]): CategoryNode[] {
  const slugs = new Set(categories.map((c) => c.slug));
  const nodes = new Map(categories.map((c) => [c.slug, { ...c, children: [] as CategoryNode[] }]));
  const roots: CategoryNode[] = [];
  for (const c of [...categories].sort(byOrder)) {
    const node = nodes.get(c.slug)!;
    if (c.parentSlug && c.parentSlug !== c.slug && slugs.has(c.parentSlug)) nodes.get(c.parentSlug)!.children.push(node);
    else roots.push(node);
  }
  return roots;
}

/** The slug itself and every category below it. */
export function descendantSlugs(categories: Category[], slug: string): string[] {
  const out = [slug];
  for (let i = 0; i < out.length && out.length < 200; i++) {
    for (const c of categories) if (c.parentSlug === out[i] && !out.includes(c.slug)) out.push(c.slug);
  }
  return out;
}

/** The ancestors of a category, nearest first. */
export function ancestorSlugs(categories: Category[], slug: string): string[] {
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const out: string[] = [];
  let parent = bySlug.get(slug)?.parentSlug;
  while (parent && !out.includes(parent) && parent !== slug) {
    out.push(parent);
    parent = bySlug.get(parent)?.parentSlug;
  }
  return out;
}

/**
 * A product placed in a subcategory also belongs to its parent categories, so
 * the parent page and the parent filter list it without the editor ticking both.
 */
export function withAncestorCategories(product: Product, categories: Category[]): Product {
  const slugs = [...product.categorySlugs];
  for (const s of product.categorySlugs) for (const a of ancestorSlugs(categories, s)) if (!slugs.includes(a)) slugs.push(a);
  return slugs.length === product.categorySlugs.length ? product : { ...product, categorySlugs: slugs };
}

/** Menu entries for the category tree (desktop dropdown, mobile menu). */
export function categoryNavItems(categories: Category[]): NavItem[] {
  const toItem = (n: CategoryNode): NavItem => ({
    label: n.title,
    href: { pathname: '/categories/[slug]', params: { slug: n.slug } },
    ...(n.children.length ? { children: n.children.map(toItem) } : {}),
  });
  return categoryTree(menuCategories(categories)).map(toItem);
}

/**
 * Category tree on top of any provider: the "Categories" menu entry lists the live
 * tree (parent → subcategories) and a product in a subcategory also belongs to its
 * parents, so parent pages and filters include it. Pure derivation, no extra data.
 */
export function withCategoryTree(provider: ContentProvider): ContentProvider {
  const productsIn = (products: Product[], categories: Category[]) => products.map((p) => withAncestorCategories(p, categories));
  return {
    ...provider,
    async getNavigation(locale) {
      const [nav, categories] = await Promise.all([provider.getNavigation(locale), provider.getCategories(locale)]);
      const tree = categoryNavItems(categories);
      return { ...nav, main: nav.main.map((i) => (i.categoryMenu ? { ...i, children: tree } : i)) };
    },
    async getProducts(locale) {
      const [products, categories] = await Promise.all([provider.getProducts(locale), provider.getCategories(locale)]);
      return productsIn(products, categories);
    },
    async getProduct(locale, slug) {
      const [product, categories] = await Promise.all([provider.getProduct(locale, slug), provider.getCategories(locale)]);
      return product ? withAncestorCategories(product, categories) : null;
    },
  };
}

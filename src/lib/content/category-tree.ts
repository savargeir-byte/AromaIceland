import type { BentoTile, Category, ContentProvider, HomePage, InternalHref, NavItem, Product } from './types';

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

const categorySlugOf = (href?: InternalHref) => (href && 'params' in href && href.pathname === '/categories/[slug]' ? href.params.slug : undefined);

/** Drops links to categories that are hidden, archived or unpublished. */
function liveLinks(items: NavItem[], shown: Set<string>): NavItem[] {
  return items.filter((i) => {
    const slug = categorySlugOf(i.href);
    return !slug || shown.has(slug);
  });
}

/** A home tile generated from a category (title, description and image as edited in the Studio). */
function categoryTile(c: Category): BentoTile {
  return {
    key: `category-${c.slug}`,
    title: c.title,
    description: c.description,
    image: c.heroImage ?? c.image,
    mobileImage: c.heroMobileImage,
    href: { pathname: '/categories/[slug]', params: { slug: c.slug } },
    size: 'square',
    motion: 'zoom',
    lighting: 'steel',
    overlay: 'medium',
    textPlacement: 'bottom-left',
    aspect: 'auto',
  };
}

/**
 * Category tiles in the home bento sections follow the live categories: a tile for a
 * hidden/archived category is removed, and every featured ("Valinn flokkur") top-level
 * category without a tile gets one after the existing category tiles.
 */
export function liveCategoryTiles(home: HomePage, categories: Category[]): HomePage {
  const shown = menuCategories(categories);
  const shownSlugs = new Set(shown.map((c) => c.slug));
  const featured = shown.filter((c) => c.featured && !c.parentSlug).sort(byOrder);
  return {
    ...home,
    sections: home.sections.map((s) => {
      if (s.type !== 'bento' || !s.tiles?.some((t) => categorySlugOf(t.href))) return s;
      const tiles = s.tiles.filter((t) => {
        const slug = categorySlugOf(t.href);
        return !slug || shownSlugs.has(slug);
      });
      const linked = new Set(tiles.map((t) => categorySlugOf(t.href)));
      const extra = featured.filter((c) => !linked.has(c.slug)).map(categoryTile);
      const at = tiles.findLastIndex((t) => categorySlugOf(t.href)) + 1;
      return { ...s, tiles: [...tiles.slice(0, at), ...extra, ...tiles.slice(at)] };
    }),
  };
}

/**
 * Category tree on top of any provider: the "Categories" menu entry lists the live
 * tree (parent → subcategories), links and home tiles follow the live categories, and
 * a product in a subcategory also belongs to its parents, so parent pages and filters
 * include it. Pure derivation, no extra data.
 */
export function withCategoryTree(provider: ContentProvider): ContentProvider {
  const productsIn = (products: Product[], categories: Category[]) => products.map((p) => withAncestorCategories(p, categories));
  return {
    ...provider,
    async getNavigation(locale) {
      const [nav, categories] = await Promise.all([provider.getNavigation(locale), provider.getCategories(locale)]);
      const tree = categoryNavItems(categories);
      const shown = new Set(menuCategories(categories).map((c) => c.slug));
      return {
        ...nav,
        main: liveLinks(nav.main, shown).map((i) => (i.categoryMenu ? { ...i, children: tree } : i)),
        footer: nav.footer.map((col) => ({ ...col, links: liveLinks(col.links, shown) })),
      };
    },
    async getHomePage(locale) {
      const [home, categories] = await Promise.all([provider.getHomePage(locale), provider.getCategories(locale)]);
      return liveCategoryTiles(home, categories);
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

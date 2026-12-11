import { isSaleActive } from './pricing';
import type { BentoTile, Category, ContentProvider, HomePage, InternalHref, NavItem, Product, SiteContent } from './types';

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

/** Title for duplicate checks: case, accents and spacing ignored ("Tilboð" = "tilbod"). */
const titleKey = (title?: string) =>
  (title ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/ð/g, 'd')
    .replace(/þ/g, 'th')
    .replace(/æ/g, 'ae')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Category tiles in the home bento sections follow the live categories: a tile for a
 * hidden/archived category is removed, and every featured ("Valinn flokkur") top-level
 * category without a tile gets one after the existing category tiles. A category counts
 * as having a tile when a tile links to it or already carries its title (e.g. an "Offers"
 * tile that links to the all-offers page), so the section never shows the same tile twice.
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
      const titled = new Set(tiles.map((t) => titleKey(t.title)));
      const extra = featured.filter((c) => !linked.has(c.slug) && !titled.has(titleKey(c.title))).map(categoryTile);
      const at = tiles.findLastIndex((t) => categorySlugOf(t.href)) + 1;
      return { ...s, tiles: [...tiles.slice(0, at), ...extra, ...tiles.slice(at)] };
    }),
  };
}

/**
 * The product as the public site shows it (pure; `now` is the render time):
 *  - categories are limited to the live ones (hidden – `visible: false` – archived and
 *    unpublished categories are not in `liveSlugs`), so a product never appears under
 *    a category visitors cannot see;
 *  - the primary category is kept only when it is still one of those categories;
 *  - `salePrice` is kept only while the sale is ACTIVE (switch, price and dates, see
 *    pricing.ts). Every listing, badge, filter and the Offers page read `salePrice`, so
 *    an ended or scheduled sale shows the regular price everywhere at once.
 */
export function publicProduct(product: Product, liveSlugs: ReadonlySet<string>, now: Date): Product {
  const { salePrice, primaryCategorySlug, ...rest } = product;
  const categorySlugs = product.categorySlugs.filter((s) => liveSlugs.has(s));
  const out: Product = { ...rest, categorySlugs };
  if (primaryCategorySlug && categorySlugs.includes(primaryCategorySlug)) out.primaryCategorySlug = primaryCategorySlug;
  if (salePrice !== undefined && isSaleActive(product, now)) out.salePrice = salePrice;
  return out;
}

/** The category shown in breadcrumbs: the editor's primary category, else the first one. */
export function primaryCategoryOf(product: Pick<Product, 'categorySlugs' | 'primaryCategorySlug'>, categories: Category[]): Category | undefined {
  const slug = product.primaryCategorySlug ?? product.categorySlugs[0];
  return categories.find((c) => c.slug === slug) ?? categories.find((c) => product.categorySlugs.includes(c.slug));
}

/**
 * Category tree on top of any provider: the "Categories" menu entry lists the live
 * tree (parent → subcategories), links and home tiles follow the live categories, and
 * a product in a subcategory also belongs to its parents, so parent pages and filters
 * include it. Products also pass through `publicProduct` (live categories only, active
 * sales only). Pure derivation, no extra data.
 */
export function withCategoryTree(provider: ContentProvider): SiteContent {
  const forSite = (product: Product, categories: Category[], now: Date) =>
    withAncestorCategories(publicProduct(product, new Set(categories.map((c) => c.slug)), now), categories);
  const productsIn = (products: Product[], categories: Category[]) => {
    const now = new Date();
    return products.map((p) => forSite(p, categories, now));
  };
  const site: SiteContent = {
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
      return product ? forSite(product, categories, new Date()) : null;
    },
    async getRelatedProducts(locale, product, limit) {
      const related = (p: Pick<Product, 'slug' | 'categorySlugs'>) => p.slug !== product.slug && p.categorySlugs.some((c) => product.categorySlugs.includes(c));
      if (!provider.getProductIndex) return (await site.getProducts(locale)).filter(related).slice(0, limit);
      // Only the related products' own content is read, so a page depends on those products alone.
      const [index, categories] = await Promise.all([provider.getProductIndex(locale), provider.getCategories(locale)]);
      const live = new Set(categories.map((c) => c.slug));
      const slugs = index
        .map((e) => ({ slug: e.slug, categorySlugs: e.categorySlugs.filter((s) => live.has(s)).flatMap((s) => [s, ...ancestorSlugs(categories, s)]) }))
        .filter(related)
        .slice(0, limit)
        .map((e) => e.slug);
      const found = await Promise.all(slugs.map((s) => site.getProduct(locale, s)));
      return found.filter((p): p is Product => p !== null);
    },
  };
  return site;
}

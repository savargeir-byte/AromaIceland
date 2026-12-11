import { describe, expect, it, vi } from 'vitest';
import {
  ancestorSlugs,
  categoryNavItems,
  categoryTree,
  descendantSlugs,
  liveCategoryTiles,
  menuCategories,
  withAncestorCategories,
  withCategoryTree,
} from '@/lib/content/category-tree';
import { localProvider } from '@/lib/content/local-provider';
import type { Category, ContentProvider, HomePage, Product } from '@/lib/content/types';

vi.mock('server-only', () => ({}));

const cat = (slug: string, order: number, extra: Partial<Category> = {}): Category => ({
  id: slug,
  slug,
  title: slug.toUpperCase(),
  description: '',
  image: { alt: slug },
  featured: false,
  order,
  seo: {},
  ...extra,
});

const cats = [
  cat('toys', 1),
  cat('lubes', 2),
  cat('vibrators', 2, { parentSlug: 'toys' }),
  cat('dildos', 1, { parentSlug: 'toys' }),
  cat('hidden', 3, { showInMenu: false }),
  cat('under-hidden', 1, { parentSlug: 'hidden' }),
  cat('orphan', 9, { parentSlug: 'archived-parent' }),
];

describe('category tree (Sanity-driven, no hardcoded list)', () => {
  it('nests subcategories under their parent in editor order', () => {
    const tree = categoryTree(cats);
    expect(tree.map((n) => n.slug)).toEqual(['toys', 'lubes', 'hidden', 'orphan']);
    expect(tree[0]!.children.map((n) => n.slug)).toEqual(['dildos', 'vibrators']);
  });

  it('hides categories switched off in the Studio, and their subcategories, from menus and filters', () => {
    const shown = menuCategories(cats).map((c) => c.slug);
    expect(shown).not.toContain('hidden');
    expect(shown).not.toContain('under-hidden');
    // A subcategory whose parent was archived moves to the top level instead of vanishing.
    expect(shown).toContain('orphan');
  });

  it('resolves descendants and ancestors', () => {
    expect(descendantSlugs(cats, 'toys').sort()).toEqual(['dildos', 'toys', 'vibrators']);
    expect(ancestorSlugs(cats, 'vibrators')).toEqual(['toys']);
    expect(ancestorSlugs(cats, 'orphan')).toEqual(['archived-parent']);
  });

  it('a product in a subcategory is listed under its parent too', () => {
    const p = { slug: 'x', categorySlugs: ['vibrators'] } as Product;
    expect(withAncestorCategories(p, cats).categorySlugs).toEqual(['vibrators', 'toys']);
  });

  it('builds a two-level menu', () => {
    const items = categoryNavItems(cats);
    expect(items.map((i) => i.label)).toEqual(['TOYS', 'LUBES', 'ORPHAN']);
    expect(items[0]!.children!.map((i) => i.href)).toEqual([
      { pathname: '/categories/[slug]', params: { slug: 'dildos' } },
      { pathname: '/categories/[slug]', params: { slug: 'vibrators' } },
    ]);
  });

  it('related products: the same answer from the product index as from the whole catalog', async () => {
    const prod = (slug: string, categorySlugs: string[]) => ({ slug, categorySlugs }) as Product;
    const all = [prod('a', ['dildos']), prod('b', ['lubes']), prod('c', ['toys']), prod('d', ['hidden']), prod('e', ['vibrators'])];
    const base: ContentProvider = {
      ...localProvider,
      getCategories: async () => cats.filter((c) => c.slug !== 'lubes'),
      getProducts: async () => all,
      getProduct: async (_l, s) => all.find((p) => p.slug === s) ?? null,
    };
    const viaCatalog = await withCategoryTree(base).getRelatedProducts('is', withAncestorCategories(all[0]!, cats), 4);
    const viaIndex = await withCategoryTree({ ...base, getProductIndex: async () => all.map(({ slug, categorySlugs }) => ({ slug, categorySlugs })) }).getRelatedProducts(
      'is',
      withAncestorCategories(all[0]!, cats),
      4,
    );
    expect(viaCatalog.map((p) => p.slug)).toEqual(['c', 'e']);
    expect(viaIndex.map((p) => p.slug)).toEqual(['c', 'e']);
  });

  it('fills the "Categories" menu entry from whatever categories the provider returns', async () => {
    const provider: ContentProvider = { ...localProvider, getCategories: async () => cats };
    const { main } = await withCategoryTree(provider).getNavigation('is');
    const menu = main.find((i) => i.categoryMenu)!;
    expect(menu.children!.map((c) => c.label)).toEqual(['TOYS', 'LUBES', 'ORPHAN']);
    expect(menu.children![0]!.children!.map((c) => c.label)).toEqual(['DILDOS', 'VIBRATORS']);
  });

  it('drops menu and footer links to categories that are hidden, archived or unpublished', async () => {
    const repoCats = await localProvider.getCategories('is');
    const local = await localProvider.getNavigation('is');
    // The menu links straight to two categories (an editor can add such links in the Studio).
    const linked = repoCats.slice(0, 2).map((c) => c.slug);
    expect(linked).toHaveLength(2);
    const nav = {
      ...local,
      main: [...local.main, ...linked.map((slug) => ({ label: slug, href: { pathname: '/categories/[slug]' as const, params: { slug } } }))],
    };
    const base = { ...localProvider, getNavigation: async () => nav };
    const without = repoCats.filter((c) => !linked.includes(c.slug));
    const { main } = await withCategoryTree({ ...base, getCategories: async () => without }).getNavigation('is');
    expect(main.some((i) => 'params' in i.href)).toBe(false);
    const all = await withCategoryTree({ ...base, getCategories: async () => repoCats }).getNavigation('is');
    expect(all.main.filter((i) => 'params' in i.href)).toHaveLength(linked.length);
  });
});

describe('home tiles follow the live categories', () => {
  const tileSlugs = (home: HomePage) =>
    home.sections
      .filter((s) => s.type === 'bento')
      .flatMap((s) => s.tiles ?? [])
      .map((t) => (t.href && 'params' in t.href ? t.href.params.slug : t.key));

  it('removes tiles of hidden categories and adds featured categories without a tile', async () => {
    const home = await localProvider.getHomePage('is');
    const before = tileSlugs(home);
    const tiled = (await localProvider.getCategories('is')).filter((c) => before.includes(c.slug));
    expect(tiled.length).toBeGreaterThan(1);
    const [first, ...rest] = tiled;
    const live = [{ ...first!, showInMenu: false }, ...rest, cat('new-featured', 50, { featured: true, title: 'Nýr flokkur' }), cat('plain', 51)];
    const after = tileSlugs(liveCategoryTiles(home, live));
    expect(after).not.toContain(first!.slug);
    expect(after).toContain('new-featured');
    expect(after).not.toContain('plain');
    // Generated tiles go after the existing category tiles, before "All products" etc.
    expect(after.indexOf('new-featured')).toBe(after.indexOf(rest.at(-1)!.slug) + 1);
    const tile = liveCategoryTiles(home, live).sections.flatMap((s) => s.tiles ?? []).find((t) => t.key === 'category-new-featured')!;
    expect(tile.title).toBe('Nýr flokkur');
  });

  it('does not add a featured category tile when a tile already has its title', async () => {
    const home = await localProvider.getHomePage('is');
    const tiles = home.sections.flatMap((s) => s.tiles ?? []);
    const offers = tiles.find((t) => t.key === 'offers')!;
    expect(offers.href).toEqual({ pathname: '/offers' });
    const live = [...(await localProvider.getCategories('is')), cat('tilbod-2', 60, { featured: true, title: '  TILBOD ' })];
    const keys = liveCategoryTiles(home, live).sections.flatMap((s) => s.tiles ?? []).map((t) => t.key);
    expect(keys).not.toContain('category-tilbod-2');
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('leaves bento sections without category tiles untouched', () => {
    const home = { hero: {} as HomePage['hero'], seo: {}, sections: [{ key: 'b', type: 'bento' as const, visible: true, title: 'B', tiles: [] }] };
    expect(liveCategoryTiles(home, [cat('x', 1, { featured: true })])).toEqual(home);
  });
});

describe('hybrid provider (repository content + live Sanity categories)', () => {
  it('uses live categories, merges approved Sanity products and falls back on errors', async () => {
    const { hybridProvider } = await import('@/lib/content');
    const repo = await localProvider.getProducts('is');
    const edited = { ...repo[0]!, price: 1 };
    const added = { ...repo[0]!, id: 'new', slug: 'brand-new' };
    const live = hybridProvider(localProvider, { getCategories: async () => cats, getProducts: async () => [edited, added] });
    expect((await live.getCategories('is')).map((c) => c.slug)).toEqual(cats.map((c) => c.slug));
    const products = await live.getProducts('is');
    expect(products).toHaveLength(repo.length + 1);
    expect(products.find((p) => p.slug === edited.slug)!.price).toBe(1);
    expect(await live.getProduct('is', 'brand-new')).not.toBeNull();

    const errors: string[] = [];
    const down = hybridProvider(
      localProvider,
      { getCategories: async () => Promise.reject(new Error('down')), getProducts: async () => Promise.reject(new Error('down')) },
      (m) => errors.push(m),
    );
    expect((await down.getCategories('is')).map((c) => c.slug)).toEqual((await localProvider.getCategories('is')).map((c) => c.slug));
    expect(await down.getProducts('is')).toHaveLength(repo.length);
    expect(errors).toEqual(['getCategories', 'getProducts']);
  });

  it('serves the owner’s site content from Sanity and falls back to the repository per call', async () => {
    const { hybridProvider, SITE_METHODS } = await import('@/lib/content');
    const repoHome = await localProvider.getHomePage('is');
    const ownerHome = { ...repoHome, sections: repoHome.sections.map((s) => (s.key === 'featured' ? { ...s, title: 'Breytt í Studio' } : s)) };
    const errors: string[] = [];
    const live = hybridProvider(
      localProvider,
      {
        getCategories: async () => cats,
        getProducts: async () => [],
        getHomePage: async () => ownerHome,
        getFaqs: async () => [],
        getNavigation: async () => Promise.reject(new Error('down')),
      },
      (m) => errors.push(m),
    );
    expect((await live.getHomePage('is')).sections.find((s) => s.key === 'featured')?.title).toBe('Breytt í Studio');
    // An empty FAQ list from Sanity is the owner's choice, not an error.
    expect(await live.getFaqs('is')).toEqual([]);
    expect(await live.getNavigation('is')).toEqual(await localProvider.getNavigation('is'));
    expect(errors).toEqual(['getNavigation']);
    // Methods Sanity does not supply stay on the repository content.
    expect(await live.getSiteSettings('is')).toEqual(await localProvider.getSiteSettings('is'));
    expect(SITE_METHODS).toEqual(['getSiteSettings', 'getNavigation', 'getHomePage', 'getPage', 'getFaqs', 'getAnnouncements']);
  });
});

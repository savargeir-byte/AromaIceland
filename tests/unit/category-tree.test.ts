import { describe, expect, it, vi } from 'vitest';
import {
  ancestorSlugs,
  categoryNavItems,
  categoryTree,
  descendantSlugs,
  menuCategories,
  withAncestorCategories,
  withCategoryTree,
} from '@/lib/content/category-tree';
import { localProvider } from '@/lib/content/local-provider';
import type { Category, ContentProvider, Product } from '@/lib/content/types';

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

  it('fills the "Categories" menu entry from whatever categories the provider returns', async () => {
    const provider: ContentProvider = { ...localProvider, getCategories: async () => cats };
    const { main } = await withCategoryTree(provider).getNavigation('is');
    const menu = main.find((i) => i.categoryMenu)!;
    expect(menu.children!.map((c) => c.label)).toEqual(['TOYS', 'LUBES', 'ORPHAN']);
    expect(menu.children![0]!.children!.map((c) => c.label)).toEqual(['DILDOS', 'VIBRATORS']);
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
});

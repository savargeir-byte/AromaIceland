import { describe, expect, it, vi } from 'vitest';
import { withCategoryTree, menuCategories, primaryCategoryOf } from '@/lib/content/category-tree';
import { e2eFixturesEnabled } from '@/lib/content/e2e-fixtures-guard';
import { FIXTURE_SLUGS, fixtureProvider } from '@/lib/content/e2e-fixtures';
import { localProvider } from '@/lib/content/local-provider';

vi.mock('server-only', () => ({}));

describe('fixture guard (never served to visitors)', () => {
  const on = { E2E_FIXTURES: '1', NODE_ENV: 'development' };
  it('is on only with E2E_FIXTURES=1 off Vercel and off the production site', () => {
    expect(e2eFixturesEnabled(on)).toBe(true);
    expect(e2eFixturesEnabled({ ...on, E2E_FIXTURES: undefined })).toBe(false);
    expect(e2eFixturesEnabled({ ...on, E2E_FIXTURES: 'true' })).toBe(false);
    expect(e2eFixturesEnabled({ ...on, VERCEL: '1' })).toBe(false);
    expect(e2eFixturesEnabled({ ...on, VERCEL_ENV: 'preview' })).toBe(false);
    expect(e2eFixturesEnabled({ ...on, DEPLOY_ENV: 'preview' })).toBe(false);
    expect(e2eFixturesEnabled({ ...on, WORKERS_CI: '1' })).toBe(false);
    expect(e2eFixturesEnabled({ ...on, NEXT_PUBLIC_SITE_ENV: 'production' })).toBe(false);
  });
  it('a production build needs the explicit CI_E2E marker', () => {
    expect(e2eFixturesEnabled({ ...on, NODE_ENV: 'production' })).toBe(false);
    expect(e2eFixturesEnabled({ ...on, NODE_ENV: 'production', CI_E2E: '1' })).toBe(true);
    expect(e2eFixturesEnabled({ ...on, NODE_ENV: 'production', CI_E2E: '1', VERCEL: '1' })).toBe(false);
  });
});

describe('neutral fixture catalog through the real site rules', () => {
  const site = withCategoryTree(fixtureProvider(localProvider));
  const product = async (slug: string) => (await site.getProduct('is', slug))!;

  it('has every state with stable slugs, all neutral and noindex', async () => {
    const products = await site.getProducts('is');
    for (const slug of FIXTURE_SLUGS.products) {
      const p = products.find((x) => x.slug === slug)!;
      expect(p, slug).toBeDefined();
      expect(p.seo.noIndex).toBe(true);
    }
  });

  it('sold-out status', async () => {
    expect((await product('prof-uppseld')).availability).toBe('out_of_stock');
  });

  it('sales: only the active one keeps its sale price', async () => {
    expect((await product('prof-tilbod-virkt')).salePrice).toBe(6000);
    expect((await product('prof-tilbod-timasett')).salePrice).toBeUndefined();
    expect((await product('prof-tilbod-lokid')).salePrice).toBeUndefined();
    const offers = (await site.getProducts('is')).filter((p) => p.salePrice !== undefined).map((p) => p.slug);
    expect(offers).toContain('prof-tilbod-virkt');
    expect(offers).not.toContain('prof-tilbod-timasett');
    expect(offers).not.toContain('prof-tilbod-lokid');
  });

  it('category assignments: subcategory product is under its parent, primary category kept', async () => {
    const p = await product('prof-undirflokkur');
    expect(p.categorySlugs).toEqual(expect.arrayContaining(['prof-undirflokkur', 'prof-yfirflokkur', 'prof-falinn']));
    expect(p.primaryCategorySlug).toBe('prof-undirflokkur');
    expect(primaryCategoryOf(p, await site.getCategories('is'))!.slug).toBe('prof-undirflokkur');
  });

  it('category management: hidden category stays resolvable but out of the menu; archived category is dropped', async () => {
    const cats = await site.getCategories('is');
    expect(cats.some((c) => c.slug === 'prof-falinn')).toBe(true);
    expect(menuCategories(cats).some((c) => c.slug === 'prof-falinn')).toBe(false);
    expect((await product('prof-falinn-flokkur')).categorySlugs).toEqual(['prof-falinn']);
    expect((await product('prof-geymdur-flokkur')).categorySlugs).toEqual([]);
  });

  it('English locale has the same records', async () => {
    expect((await site.getProduct('en', 'prof-uppseld'))!.title).toBe('Test product sold out');
  });
});

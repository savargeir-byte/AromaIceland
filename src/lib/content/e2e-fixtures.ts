import { demoCategories, demoProducts } from '@/data/demo/catalog';
import { toProduct } from './local-provider';
import type { Category, ContentProvider, Locale, Product } from './types';

/**
 * END-TO-END TEST fixture catalog: invented, neutral records (the demonstration
 * catalog plus one record per state the real catalog lacks). Served ONLY when
 * `e2eFixturesEnabled()` holds (./e2e-fixtures-guard.ts: never on Vercel, never on
 * the production site, never without E2E_FIXTURES=1). No customer content is read
 * or changed. Dates are relative to the render time so the states never expire.
 *
 * States covered (slugs are stable, the e2e specs use them):
 *  - prof-uppseld           sold out
 *  - prof-tilbod-virkt      active sale (ends in 30 days)
 *  - prof-tilbod-timasett   scheduled sale (starts in 30 days) → regular price
 *  - prof-tilbod-lokid      ended sale (ended yesterday) → regular price
 *  - prof-undirflokkur      in a subcategory, primary category set → listed under the parent too
 *  - prof-falinn-flokkur    only in a category hidden from the menu → page still resolves
 *  - prof-geymdur-flokkur   only in an archived/unpublished category → no category on the site
 */

const DAY = 86_400_000;
const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * DAY).toISOString();

const L = (is: string, en: string) => ({ is, en });

type FixtureCategory = { slug: string; title: ReturnType<typeof L>; order: number; parentSlug?: string; showInMenu?: boolean };

const FIXTURE_CATEGORIES: FixtureCategory[] = [
  { slug: 'prof-yfirflokkur', title: L('Prófun: yfirflokkur', 'Test: parent category'), order: 90 },
  { slug: 'prof-undirflokkur', title: L('Prófun: undirflokkur', 'Test: subcategory'), order: 91, parentSlug: 'prof-yfirflokkur' },
  { slug: 'prof-falinn', title: L('Prófun: falinn flokkur', 'Test: hidden category'), order: 92, showInMenu: false },
  // 'prof-geymdur' is deliberately NOT listed: archived/unpublished categories never reach the site.
];

type FixtureProduct = {
  slug: string;
  title: ReturnType<typeof L>;
  categories: string[];
  primary?: string;
  price: number;
  sale?: { salePrice: number; startDays?: number; endDays?: number };
  availability?: Product['availability'];
};

const FIXTURE_PRODUCTS: FixtureProduct[] = [
  { slug: 'prof-uppseld', title: L('Prófunarvara uppseld', 'Test product sold out'), categories: ['prof-yfirflokkur'], price: 4000, availability: 'out_of_stock' },
  { slug: 'prof-tilbod-virkt', title: L('Prófunarvara á virku tilboði', 'Test product active sale'), categories: ['prof-yfirflokkur'], price: 8000, sale: { salePrice: 6000, startDays: -1, endDays: 30 } },
  { slug: 'prof-tilbod-timasett', title: L('Prófunarvara tímasett tilboð', 'Test product scheduled sale'), categories: ['prof-yfirflokkur'], price: 8000, sale: { salePrice: 6000, startDays: 30, endDays: 60 } },
  { slug: 'prof-tilbod-lokid', title: L('Prófunarvara lokið tilboð', 'Test product ended sale'), categories: ['prof-yfirflokkur'], price: 8000, sale: { salePrice: 6000, startDays: -30, endDays: -1 } },
  { slug: 'prof-undirflokkur', title: L('Prófunarvara í undirflokki', 'Test product in subcategory'), categories: ['prof-undirflokkur', 'prof-falinn'], primary: 'prof-undirflokkur', price: 5000 },
  { slug: 'prof-falinn-flokkur', title: L('Prófunarvara í földum flokki', 'Test product in hidden category'), categories: ['prof-falinn'], price: 3000 },
  { slug: 'prof-geymdur-flokkur', title: L('Prófunarvara í geymdum flokki', 'Test product in archived category'), categories: ['prof-geymdur'], price: 3000 },
];

const t = (v: { is: string; en: string }, locale: Locale) => v[locale];

function fixtureCategory(c: FixtureCategory, locale: Locale): Category {
  const title = t(c.title, locale);
  return {
    id: `fixture-${c.slug}`,
    slug: c.slug,
    title,
    description: locale === 'is' ? 'Prófunarflokkur fyrir sjálfvirkar prófanir.' : 'Category used by automated tests.',
    image: { alt: title, art: { seed: c.order * 31, hue: 214, motif: 'aurora' }, width: 1200, height: 1500 },
    featured: false,
    order: c.order,
    ...(c.parentSlug ? { parentSlug: c.parentSlug } : {}),
    ...(c.showInMenu === false ? { showInMenu: false } : {}),
    // Not noindex, so the sitemap test can tell "hidden from the menu" apart (the site itself is never indexable here).
    seo: { title },
  };
}

function fixtureProduct(p: FixtureProduct, i: number, locale: Locale): Product {
  const title = t(p.title, locale);
  return {
    id: `fixture-${p.slug}`,
    slug: p.slug,
    title,
    shortDescription: locale === 'is' ? 'Hlutlaus prófunarvara.' : 'Neutral test product.',
    description: [locale === 'is' ? 'Hlutlaus prófunarvara fyrir sjálfvirkar prófanir.' : 'Neutral product used by automated tests.'],
    price: p.price,
    ...(p.sale
      ? {
          salePrice: p.sale.salePrice,
          onSale: true,
          ...(p.sale.startDays !== undefined ? { saleStart: iso(p.sale.startDays) } : {}),
          ...(p.sale.endDays !== undefined ? { saleEnd: iso(p.sale.endDays) } : {}),
        }
      : {}),
    availability: p.availability ?? 'in_stock',
    categorySlugs: p.categories,
    ...(p.primary ? { primaryCategorySlug: p.primary } : {}),
    images: [{ alt: `${title} – prófunarmynd`, art: { seed: 500 + i * 17, hue: 210, motif: 'aurora' }, width: 1200, height: 1500 }],
    featured: false,
    isNew: false,
    publishedAt: '2027-01-01',
    isDemo: true,
    seo: { title, noIndex: true },
  };
}

const categoriesFor = (locale: Locale, base: Category[]): Category[] => [...base, ...FIXTURE_CATEGORIES.map((c) => fixtureCategory(c, locale))];

const productsFor = (locale: Locale): Product[] => [
  ...demoProducts.map((p) => toProduct(p, locale)),
  ...FIXTURE_PRODUCTS.map((p, i) => fixtureProduct(p, i, locale)),
];

/** The fixture catalog on top of a provider (site pages, navigation and home page stay as they are). */
export function fixtureProvider(base: ContentProvider): ContentProvider {
  const demoCats = (locale: Locale) =>
    demoCategories.map(
      (c): Category => ({
        id: c.id,
        slug: c.slug,
        title: t(c.title, locale),
        description: t(c.description, locale),
        image: { alt: t(c.title, locale), art: { seed: c.order * 31, hue: c.hue, motif: c.motif }, width: 1200, height: 1500 },
        featured: c.featured,
        order: c.order,
        seo: { title: t(c.title, locale) },
      }),
    );
  return {
    ...base,
    name: 'local',
    getCategories: async (locale) => categoriesFor(locale, demoCats(locale)),
    getCategory: async (locale, slug) => categoriesFor(locale, demoCats(locale)).find((c) => c.slug === slug) ?? null,
    getProducts: async (locale) => productsFor(locale),
    getProduct: async (locale, slug) => productsFor(locale).find((p) => p.slug === slug) ?? null,
  };
}

export const FIXTURE_SLUGS = {
  categories: FIXTURE_CATEGORIES.map((c) => c.slug),
  products: FIXTURE_PRODUCTS.map((p) => p.slug),
} as const;

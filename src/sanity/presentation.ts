import { defineDocuments, defineLocations, type PresentationPluginOptions } from 'sanity/presentation';
import { pathnames } from '../i18n/routing';
import { PAGE_KEYS } from './schemaTypes/constants';
import type { PageKey } from '../lib/content/types';

/**
 * Presentation ("Forskoðun") routing: which document a website URL shows
 * (mainDocuments) and where a document appears on the website (locations),
 * in Icelandic and English. Only public website paths – nothing secret.
 */

type Localized = { is: string; en: string };
const PAGE_ROUTE: Record<PageKey, keyof typeof pathnames> = {
  about: '/about',
  contact: '/contact',
  faq: '/faq',
  delivery: '/delivery',
  payment: '/payment',
  terms: '/terms',
  privacy: '/privacy',
  cookies: '/cookies',
};

const localizedPath = (route: keyof typeof pathnames): Localized => {
  const p = pathnames[route];
  return typeof p === 'string' ? { is: p, en: p } : p;
};

/** Full website path for a locale, e.g. sitePath('is', '/products/[slug]', 'abc') → "/is/vorur/abc". */
export function sitePath(locale: 'is' | 'en', route: keyof typeof pathnames, slug?: string): string {
  const path = localizedPath(route)[locale].replace('[slug]', slug ?? '');
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

const withSlug = (route: '/products/[slug]' | '/categories/[slug]') => {
  const p = localizedPath(route);
  return [`/is${p.is.replace('[slug]', ':slug')}`, `/en${p.en.replace('[slug]', ':slug')}`];
};

export const presentationResolve: PresentationPluginOptions['resolve'] = {
  mainDocuments: defineDocuments([
    { route: ['/is', '/en'], filter: `_id == "homePage"` },
    { route: withSlug('/products/[slug]'), filter: `_type == "product" && slug.current == $slug` },
    { route: withSlug('/categories/[slug]'), filter: `_type == "category" && slug.current == $slug` },
    ...PAGE_KEYS.map((k) => ({
      route: [sitePath('is', PAGE_ROUTE[k.value]), sitePath('en', PAGE_ROUTE[k.value])],
      filter: `_type == "page" && key == "${k.value}"`,
    })),
  ]),
  locations: {
    homePage: defineLocations({
      locations: [
        { title: 'Forsíða (íslenska)', href: '/is' },
        { title: 'Forsíða (enska)', href: '/en' },
      ],
    }),
    siteSettings: defineLocations({ message: 'Stillingarnar eru notaðar á öllum síðum.', tone: 'positive', locations: [{ title: 'Forsíða', href: '/is' }] }),
    navigation: defineLocations({ message: 'Valmyndin birtist efst á öllum síðum.', tone: 'positive', locations: [{ title: 'Forsíða', href: '/is' }] }),
    footer: defineLocations({ message: 'Síðufóturinn birtist neðst á öllum síðum.', tone: 'positive', locations: [{ title: 'Forsíða', href: '/is' }] }),
    product: defineLocations({
      select: { title: 'title.is', slug: 'slug.current' },
      resolve: (doc) =>
        doc?.slug
          ? {
              locations: [
                { title: `${doc.title ?? 'Vara'} (íslenska)`, href: sitePath('is', '/products/[slug]', doc.slug) },
                { title: `${doc.title ?? 'Product'} (enska)`, href: sitePath('en', '/products/[slug]', doc.slug) },
                { title: 'Allar vörur', href: sitePath('is', '/products') },
              ],
            }
          : { message: 'Vöruna vantar vefslóð – smelltu á „Generate“ við Vefslóð.', tone: 'caution' },
    }),
    category: defineLocations({
      select: { title: 'title.is', slug: 'slug.current' },
      resolve: (doc) =>
        doc?.slug
          ? {
              locations: [
                { title: `${doc.title ?? 'Flokkur'} (íslenska)`, href: sitePath('is', '/categories/[slug]', doc.slug) },
                { title: `${doc.title ?? 'Category'} (enska)`, href: sitePath('en', '/categories/[slug]', doc.slug) },
              ],
            }
          : { message: 'Flokkinn vantar vefslóð.', tone: 'caution' },
    }),
    page: defineLocations({
      select: { title: 'title.is', key: 'key' },
      resolve: (doc) => {
        const route = doc?.key ? PAGE_ROUTE[doc.key as PageKey] : undefined;
        return route
          ? {
              locations: [
                { title: `${doc?.title ?? 'Síða'} (íslenska)`, href: sitePath('is', route) },
                { title: `${doc?.title ?? 'Page'} (enska)`, href: sitePath('en', route) },
              ],
            }
          : { message: 'Veldu hvaða síða þetta er (reiturinn „Hvaða síða?“).', tone: 'caution' };
      },
    }),
  },
};

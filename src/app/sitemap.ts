import type { MetadataRoute } from 'next';
import { routing, type AppPathname } from '@/i18n/routing';
import { getContent } from '@/lib/content';
import type { InternalHref, PageKey } from '@/lib/content/types';
import { absoluteUrl } from '@/lib/seo';

const PAGE_ROUTES: { key: PageKey; pathname: AppPathname }[] = [
  { key: 'about', pathname: '/about' },
  { key: 'contact', pathname: '/contact' },
  { key: 'faq', pathname: '/faq' },
  { key: 'delivery', pathname: '/delivery' },
  { key: 'payment', pathname: '/payment' },
  { key: 'terms', pathname: '/terms' },
  { key: 'privacy', pathname: '/privacy' },
  { key: 'cookies', pathname: '/cookies' },
];

function entry(href: InternalHref, lastModified?: string, priority = 0.6): MetadataRoute.Sitemap[number] {
  const languages = Object.fromEntries(routing.locales.map((l) => [l, absoluteUrl(l, href)]));
  return {
    url: absoluteUrl(routing.defaultLocale, href),
    lastModified: lastModified ? new Date(lastModified) : undefined,
    priority,
    alternates: { languages },
  };
}

/**
 * Sitemap with hreflang alternates. Excludes: draft/noindex pages, search, bag.
 * (robots.txt blocks everything outside production anyway.)
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const content = await getContent();
  const locale = routing.defaultLocale;
  const [products, categories, pages] = await Promise.all([
    content.getProducts(locale),
    content.getCategories(locale),
    Promise.all(PAGE_ROUTES.map(async (r) => ({ ...r, page: await content.getPage(locale, r.key) }))),
  ]);

  return [
    entry({ pathname: '/' }, undefined, 1),
    entry({ pathname: '/products' }, undefined, 0.9),
    entry({ pathname: '/offers' }, undefined, 0.8),
    ...categories.filter((c) => !c.seo.noIndex).map((c) => entry({ pathname: '/categories/[slug]', params: { slug: c.slug } }, undefined, 0.8)),
    ...products
      // previewUnapproved exists only in an editor's draft-mode request; never list it.
      .filter((p) => !p.seo.noIndex && !p.previewUnapproved)
      .map((p) => entry({ pathname: '/products/[slug]', params: { slug: p.slug } }, p.publishedAt, 0.7)),
    ...pages
      .filter((r) => r.page && r.page.status === 'approved' && !r.page.seo.noIndex)
      .map((r) => entry({ pathname: r.pathname } as InternalHref, r.page!.updatedAt, 0.5)),
  ];
}

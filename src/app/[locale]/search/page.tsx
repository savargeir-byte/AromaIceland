import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getPathname } from '@/i18n/navigation';
import { getContent } from '@/lib/content';
import type { PageKey, SearchDocument } from '@/lib/content/types';
import { buildMetadata } from '@/lib/seo';
import { PageHeader } from '@/components/content/page-header';
import { SearchView } from '@/components/catalog/search-view';
import { resolveLocale, type LocaleParams } from '../_lib/params';

const PAGE_KEYS: PageKey[] = ['about', 'contact', 'faq', 'delivery', 'payment', 'terms', 'privacy', 'cookies'];

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'search' });
  // Internal search result pages should not be indexed.
  return buildMetadata({ locale, href: { pathname: '/search' }, title: t('title'), noIndex: true });
}

export default async function SearchPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'search' });
  const content = await getContent();
  const [products, categories, pages] = await Promise.all([
    content.getProducts(locale),
    content.getCategories(locale),
    Promise.all(PAGE_KEYS.map((k) => content.getPage(locale, k))),
  ]);
  const docs: SearchDocument[] = [
    ...products.map((p) => ({
      kind: 'product' as const,
      id: p.id,
      title: p.title,
      text: `${p.shortDescription} ${p.description.join(' ')}`,
      href: { pathname: '/products/[slug]' as const, params: { slug: p.slug } },
      image: p.images[0],
      price: p.price,
      salePrice: p.salePrice,
    })),
    ...categories.map((c) => ({
      kind: 'category' as const,
      id: c.id,
      title: c.title,
      text: c.description,
      href: { pathname: '/categories/[slug]' as const, params: { slug: c.slug } },
      image: c.image,
    })),
    ...pages.flatMap((p) =>
      p
        ? [
            {
              kind: 'page' as const,
              id: p.key,
              title: p.title,
              text: p.intro,
              href: { pathname: `/${p.key}` as '/about' },
            },
          ]
        : [],
    ),
  ];
  return (
    <>
      <PageHeader locale={locale} crumbs={[{ label: t('title') }]} title={t('title')} />
      <div className="container-page py-12 md:py-16">
        <SearchView docs={docs} action={getPathname({ locale, href: '/search' })} />
      </div>
    </>
  );
}

import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';
import { Catalog } from '@/components/catalog/catalog';
import { PageHeader } from '@/components/content/page-header';
import { resolveLocale, type LocaleParams } from '../../_lib/params';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'catalog' });
  return buildMetadata({ locale, href: { pathname: '/products' }, title: t('title'), description: t('intro') });
}

export default async function ProductsPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'catalog' });
  const content = await getContent();
  const [products, categories] = await Promise.all([content.getProducts(locale), content.getCategories(locale)]);
  return (
    <>
      <PageHeader locale={locale} crumbs={[{ label: t('title') }]} title={t('title')} intro={t('intro')} />
      <div className="container-page py-12 md:py-16">
        <Catalog products={products} categories={categories} />
      </div>
    </>
  );
}

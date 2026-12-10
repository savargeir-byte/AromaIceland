import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';
import { PageHeader } from '@/components/content/page-header';
import { BagView } from '@/components/bag/bag-view';
import { resolveLocale, type LocaleParams } from '../_lib/params';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'bag' });
  return buildMetadata({ locale, href: { pathname: '/bag' }, title: t('title'), noIndex: true });
}

export default async function BagPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'bag' });
  const products = await (await getContent()).getProducts(locale);
  return (
    <>
      <PageHeader locale={locale} crumbs={[{ label: t('title') }]} title={t('title')} />
      <div className="container-page py-12 md:py-16">
        <BagView
          products={products.map((p) => ({ id: p.id, availability: p.availability, slug: p.slug, title: p.title, price: p.price, salePrice: p.salePrice, image: p.images[0] }))}
        />
      </div>
    </>
  );
}

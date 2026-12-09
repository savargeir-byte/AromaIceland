import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';
import { isOnSale } from '@/lib/catalog';
import { Catalog, EmptyState } from '@/components/catalog/catalog';
import { ButtonLink } from '@/components/ui/button';
import { PageHeader } from '@/components/content/page-header';
import { resolveLocale, type LocaleParams } from '../_lib/params';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'offers' });
  return buildMetadata({ locale, href: { pathname: '/offers' }, title: t('title'), description: t('intro') });
}

/**
 * Offers (/is/tilbod, /en/offers): exactly the products whose sale is ACTIVE now.
 * Providers keep `salePrice` only while the "Á tilboði" switch, the prices and the
 * sale window allow it, and pages re-render at least every 10 minutes (the
 * Sanity fetch safety net), so offers appear and disappear on their own.
 */
export default async function OffersPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'offers' });
  const content = await getContent();
  const [products, categories] = await Promise.all([content.getProducts(locale), content.getCategories(locale)]);
  const offers = products.filter(isOnSale);
  return (
    <>
      <PageHeader locale={locale} crumbs={[{ label: t('title') }]} title={t('title')} intro={t('intro')} />
      <div className="container-page py-12 md:py-16" data-testid="offers">
        {offers.length > 0 ? (
          <Catalog products={offers} categories={categories.filter((c) => offers.some((p) => p.categorySlugs.includes(c.slug)))} saleOnly />
        ) : (
          <EmptyState
            title={t('empty')}
            hint={t('emptyHint')}
            action={
              <ButtonLink href="/products" variant="secondary">
                {t('browseAll')}
              </ButtonLink>
            }
          />
        )}
      </div>
    </>
  );
}

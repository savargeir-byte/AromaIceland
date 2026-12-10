import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getContent } from '@/lib/content';
import { buildMetadata } from '@/lib/seo';
import { PageHeader } from '@/components/content/page-header';
import { CheckoutView } from '@/components/checkout/checkout-view';
import { resolveLocale, type LocaleParams } from '../_lib/params';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'checkout' });
  return buildMetadata({ locale, href: { pathname: '/checkout' }, title: t('title'), noIndex: true });
}

/** Static shell: products come from the prerendered catalog; config and submission happen in the browser. */
export default async function CheckoutPage({ params }: LocaleParams) {
  const locale = await resolveLocale(params);
  const t = await getTranslations({ locale, namespace: 'checkout' });
  const content = await getContent();
  const products = await content.getProducts(locale);
  const { contact } = await content.getSiteSettings(locale);
  // Only a verified, owner-entered address is shown; nothing is hard-coded.
  const ordersEmail = contact?.verified ? contact.ordersEmail : undefined;
  return (
    <>
      <PageHeader locale={locale} crumbs={[{ label: t('title') }]} title={t('title')} />
      <div className="container-page py-12 md:py-16">
        <CheckoutView
          ordersEmail={ordersEmail}
          products={products.map((p) => ({ id: p.id, slug: p.slug, title: p.title, price: p.price, salePrice: p.salePrice, availability: p.availability }))}
        />
      </div>
    </>
  );
}

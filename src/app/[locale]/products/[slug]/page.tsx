import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { Info } from 'lucide-react';
import { routing } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
import { getContent } from '@/lib/content';
import { absoluteUrl, buildMetadata } from '@/lib/seo';
import { effectivePrice } from '@/lib/catalog';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { JsonLd } from '@/components/ui/json-ld';
import { ProductGallery } from '@/components/catalog/product-gallery';
import { AddToBag } from '@/components/catalog/add-to-bag';
import { ProductCard } from '@/components/catalog/product-card';
import { SectionHeading } from '@/components/ui/section-heading';
import type { SlugParams } from '../../_lib/params';
import { cn } from '@/lib/cn';

export const dynamicParams = true;

export async function generateStaticParams() {
  const content = await getContent();
  const products = await content.getProducts(routing.defaultLocale);
  return routing.locales.flatMap((locale) => products.map((p) => ({ locale, slug: p.slug })));
}

async function load(params: SlugParams['params']) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const content = await getContent();
  const product = await content.getProduct(locale, slug);
  if (!product) notFound();
  return { locale, product, content };
}

export async function generateMetadata({ params }: SlugParams): Promise<Metadata> {
  const { locale, product } = await load(params);
  return buildMetadata({
    locale,
    href: { pathname: '/products/[slug]', params: { slug: product.slug } },
    title: product.seo.title ?? product.title,
    description: product.seo.description ?? product.shortDescription,
    noIndex: product.seo.noIndex,
  });
}

const availabilityTone = {
  in_stock: 'text-success',
  low_stock: 'text-warning',
  out_of_stock: 'text-fg-subtle',
  preorder: 'text-accent-soft',
} as const;

const schemaAvailability = {
  in_stock: 'https://schema.org/InStock',
  low_stock: 'https://schema.org/LimitedAvailability',
  out_of_stock: 'https://schema.org/OutOfStock',
  preorder: 'https://schema.org/PreOrder',
} as const;

export default async function ProductPage({ params }: SlugParams) {
  const { locale, product, content } = await load(params);
  const t = await getTranslations({ locale });
  const [categories, all] = await Promise.all([content.getCategories(locale), content.getProducts(locale)]);
  const productCats = categories.filter((c) => product.categorySlugs.includes(c.slug));
  const primaryCat = productCats[0];
  const related = all
    .filter((p) => p.slug !== product.slug && p.categorySlugs.some((c) => product.categorySlugs.includes(c)))
    .slice(0, 4);

  return (
    <>
      <div className="container-page pt-8">
        <Breadcrumbs
          locale={locale}
          items={[
            { label: t('catalog.title'), href: { pathname: '/products' } },
            ...(primaryCat ? [{ label: primaryCat.title, href: { pathname: '/categories/[slug]' as const, params: { slug: primaryCat.slug } } }] : []),
            { label: product.title },
          ]}
        />
      </div>
      <article className="container-page relative isolate grid gap-10 py-10 lg:grid-cols-[1.15fr_1fr] lg:gap-20 lg:py-16" data-lighting="amethyst">
        <div aria-hidden className="pointer-events-none absolute left-0 top-0 -z-10 h-[40rem] w-[60%] bg-[radial-gradient(closest-side,rgb(147_51_234/0.25),transparent)]" />
        <ProductGallery images={product.images} />
        <div className="min-w-0 lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start lg:pt-4">
          <div className="flex flex-wrap gap-2">
            {product.isDemo ? <Badge tone="demo">{t('common.demoBadge')}</Badge> : null}
            {product.isNew ? <Badge tone="accent">{t('product.new')}</Badge> : null}
            {product.salePrice !== undefined && product.salePrice < product.price ? <Badge tone="sale">{t('product.sale')}</Badge> : null}
          </div>
          <h1 className="mt-5 font-display text-display-lg text-fg">{product.title}</h1>
          <p className="mt-4 text-lg text-fg-muted">{product.shortDescription}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2">
            <Price price={product.price} salePrice={product.salePrice} size="lg" />
            <p className={cn('inline-flex items-center gap-2 text-sm', availabilityTone[product.availability])} data-testid="availability">
              <span aria-hidden className="size-1.5 rounded-full bg-current" />
              {t(`product.availability.${product.availability}`)}
            </p>
          </div>
          {product.isDemo ? (
            <p role="note" className="mt-6 flex gap-3 rounded-2xl border border-line bg-white/[0.02] p-4 text-sm text-fg-muted" data-testid="demo-notice">
              <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-soft" />
              {t('product.demoNotice')}
            </p>
          ) : null}
          <div className="mt-8">
            <AddToBag slug={product.slug} title={product.title} availability={product.availability} />
          </div>

          <div className="mt-12 border-t border-line pt-8">
            <h2 className="eyebrow mb-4 text-fg-subtle">{t('product.description')}</h2>
            <div className="space-y-4 text-fg-muted">
              {product.description.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>
          {product.details?.length ? (
            <div className="mt-8 border-t border-line pt-8">
              <h2 className="eyebrow mb-4 text-fg-subtle">{t('product.details')}</h2>
              <dl className="divide-y divide-line text-sm">
                {product.details.map((d) => (
                  <div key={d.label} className="flex justify-between gap-6 py-3">
                    <dt className="text-fg-subtle">{d.label}</dt>
                    <dd className="text-right text-fg">{d.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
          {productCats.length ? (
            <div className="mt-8 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-fg-subtle">{t('product.categories')}:</span>
              {productCats.map((c) => (
                <Link
                  key={c.slug}
                  href={{ pathname: '/categories/[slug]', params: { slug: c.slug } }}
                  className="inline-flex min-h-10 items-center rounded-full border border-line px-4 text-fg-muted transition-colors hover:border-accent-soft/50 hover:text-fg"
                >
                  {c.title}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </article>

      {related.length ? (
        <section aria-labelledby="related-title" className="container-page py-16 md:py-24">
          <SectionHeading id="related-title" title={t('product.related')} />
          <ul className="mt-12 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
            {related.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* Product structured data is emitted only for real, owner-approved products – never for demo data. */}
      {!product.isDemo ? (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.title,
            description: product.shortDescription,
            sku: product.id,
            ...(product.images[0]?.url ? { image: product.images.filter((i) => i.url).map((i) => i.url) } : {}),
            offers: {
              '@type': 'Offer',
              url: absoluteUrl(locale, { pathname: '/products/[slug]', params: { slug: product.slug } }),
              priceCurrency: 'ISK',
              price: effectivePrice(product),
              availability: schemaAvailability[product.availability],
            },
          }}
        />
      ) : null}
    </>
  );
}

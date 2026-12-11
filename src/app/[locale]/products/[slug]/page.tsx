import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { hasLocale } from 'next-intl';
import { ArrowUpRight, Info, Truck } from 'lucide-react';
import { routing } from '@/i18n/routing';
import { Link } from '@/i18n/navigation';
import { getContent } from '@/lib/content';
import { absoluteUrl, buildMetadata, metaDescription } from '@/lib/seo';
import { effectivePrice, isOnSale, isSoldOut } from '@/lib/catalog';
import { primaryCategoryOf } from '@/lib/content/category-tree';
import { discountPercent } from '@/lib/content/pricing';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { JsonLd } from '@/components/ui/json-ld';
import { merchantListingJsonLd } from '@/lib/structured-data/merchant-listing';
import { siteUrl } from '@/lib/env';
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
    description: metaDescription(product.seo.description, product.shortDescription, product.description[0]),
    noIndex: product.seo.noIndex,
    image: product.seo.ogImage,
  });
}

const availabilityTone = {
  in_stock: 'text-success',
  low_stock: 'text-success',
  out_of_stock: 'text-fg-subtle',
  preorder: 'text-accent-soft',
} as const;

const schemaAvailability = {
  in_stock: 'https://schema.org/InStock',
  low_stock: 'https://schema.org/InStock',
  out_of_stock: 'https://schema.org/OutOfStock',
  preorder: 'https://schema.org/PreOrder',
} as const;

export default async function ProductPage({ params }: SlugParams) {
  const { locale, product, content } = await load(params);
  const t = await getTranslations({ locale });
  // Related products are read one by one (not the whole catalog), so the page depends only on the
  // products it shows and a CMS change to another product leaves it cached.
  // The merchant policy is read only for products the owner marked eligible for merchant listings.
  const listed = product.merchantListing === 'eligible' || product.merchantListing === 'adult';
  const [categories, related, delivery, merchantPolicy] = await Promise.all([
    content.getCategories(locale),
    content.getRelatedProducts(locale, product, 4),
    content.getPage(locale, 'delivery'),
    listed && content.getMerchantPolicy ? content.getMerchantPolicy() : Promise.resolve(null),
  ]);
  const productJsonLd = merchantListingJsonLd({
    product,
    price: effectivePrice(product),
    availability: schemaAvailability[product.availability],
    url: absoluteUrl(locale, { pathname: '/products/[slug]', params: { slug: product.slug } }),
    siteUrl,
    policy: merchantPolicy,
  });
  const productCats = categories.filter((c) => product.categorySlugs.includes(c.slug));
  const primaryCat = primaryCategoryOf(product, productCats);
  const sale = isOnSale(product);
  const percent = sale ? discountPercent(product.price, product.salePrice) : 0;
  // Only shown while the sale is active (salePrice is resolved on the server); Iceland keeps UTC all year.
  const saleEnds =
    sale && product.saleEnd
      ? new Intl.DateTimeFormat(locale === 'is' ? 'is-IS' : 'en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Atlantic/Reykjavik' }).format(new Date(product.saleEnd))
      : undefined;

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
      <article
        className="container-page relative isolate grid gap-10 py-10 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:py-14 xl:gap-20"
        data-lighting="steel"
        data-testid="product-detail"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute left-0 top-0 -z-10 h-[40rem] w-[60%] bg-[radial-gradient(closest-side,rgb(91_141_184/0.18),transparent)]"
        />
        <ProductGallery images={product.images} />
        <div className="min-w-0 lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start lg:pt-2">
          <div className="flex flex-wrap gap-2">
            {product.isDemo ? <Badge tone="demo">{t('common.demoBadge')}</Badge> : null}
            {product.previewUnapproved ? <Badge tone="demo">{t('common.previewUnapprovedBadge')}</Badge> : null}
            {isSoldOut(product) ? (
              <Badge tone="soldOut" data-testid="badge-sold-out">
                {t('product.availability.out_of_stock')}
              </Badge>
            ) : null}
            {sale ? (
              <Badge tone="sale" data-testid="badge-sale">
                {percent > 0 ? t('product.saleDiscount', { percent }) : t('product.sale')}
              </Badge>
            ) : null}
            {product.isNew ? (
              <Badge tone="accent" data-testid="badge-new">
                {t('product.new')}
              </Badge>
            ) : null}
          </div>
          <h1 className="mt-5 font-display text-display-lg text-fg">{product.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-fg-muted">{product.shortDescription}</p>

          {/* Buy box: price and availability, then the single primary action. */}
          <div className="card-surface mt-8 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
              <Price price={product.price} salePrice={product.salePrice} size="lg" showDiscount />
              <p
                className={cn(
                  'inline-flex items-center gap-2 rounded-full border border-line-strong bg-white/[0.03] px-3 py-1.5 text-sm font-medium',
                  availabilityTone[product.availability],
                )}
                data-testid="availability"
              >
                <span aria-hidden className="size-1.5 rounded-full bg-current shadow-[0_0_8px_currentColor]" />
                {t(`product.availability.${product.availability === 'low_stock' ? 'in_stock' : product.availability}`)}
              </p>
            </div>
            {saleEnds ? (
              <p className="mt-3 text-sm text-fg-muted" data-testid="sale-ends">
                {t('product.saleEnds', { date: saleEnds })}
              </p>
            ) : null}
            {product.isDemo ? (
              <p role="note" className="mt-5 flex gap-3 rounded-2xl border border-line bg-white/[0.02] p-4 text-sm text-fg-muted" data-testid="demo-notice">
                <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-soft" />
                {t('product.demoNotice')}
              </p>
            ) : null}
            <div className="mt-5 border-t border-line pt-5">
              <AddToBag slug={product.slug} title={product.title} availability={product.availability} />
            </div>
          </div>

          {/* Delivery summary: title and intro of the delivery page in Sanity, linked to it. */}
          {delivery ? (
            <Link
              href="/delivery"
              className="group mt-4 flex items-center gap-4 rounded-2xl border border-line bg-white/[0.02] p-4 transition-[border-color,background-color] duration-300 hover:border-accent-soft/50 hover:bg-white/[0.04] sm:p-5"
              data-testid="delivery-summary"
            >
              <span className="info-card-icon inline-flex size-11 shrink-0 items-center justify-center rounded-2xl border border-line-strong bg-ink-800 text-accent-soft">
                <Truck aria-hidden className="size-5" strokeWidth={1.4} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-fg">{delivery.title}</span>
                {delivery.intro ? <span className="mt-0.5 block text-sm leading-relaxed text-fg-muted">{delivery.intro}</span> : null}
              </span>
              <ArrowUpRight
                aria-hidden
                className="size-4 shrink-0 text-fg-muted transition-[translate,color] duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg"
              />
            </Link>
          ) : null}

          <div className="mt-10 border-t border-line pt-8">
            <h2 className="eyebrow mb-4 text-fg-muted">{t('product.description')}</h2>
            <div className="space-y-4 leading-relaxed text-fg-muted">
              {product.description.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>
          {product.details?.length ? (
            <div className="mt-8 border-t border-line pt-8">
              <h2 className="eyebrow mb-4 text-fg-muted">{t('product.details')}</h2>
              <dl className="divide-y divide-line text-sm">
                {product.details.map((d) => (
                  <div key={d.label} className="flex justify-between gap-6 py-3">
                    <dt className="text-fg-muted">{d.label}</dt>
                    <dd className="text-right text-fg">{d.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ) : null}
          {productCats.length ? (
            <div className="mt-8 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-fg-muted">{t('product.categories')}:</span>
              {productCats.map((c) => (
                <Link
                  key={c.slug}
                  href={{ pathname: '/categories/[slug]', params: { slug: c.slug } }}
                  className="inline-flex min-h-10 items-center rounded-full border border-line-strong bg-white/[0.03] px-4 font-medium text-fg-soft transition-colors hover:border-accent-soft/60 hover:text-fg"
                >
                  {c.title}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      </article>

      {related.length ? (
        <section aria-labelledby="related-title" className="section-raised relative mt-6 py-14 md:py-20">
          <div aria-hidden className="rule-glow absolute inset-x-0 top-0 opacity-70" />
          <div className="container-page">
            <SectionHeading id="related-title" title={t('product.related')} />
            <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4 lg:gap-6">
              {related.map((p) => (
                <li key={p.id}>
                  <ProductCard product={p} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* Merchant listing structured data: owner-marked eligible products with real images only (src/lib/structured-data). */}
      {productJsonLd ? <JsonLd data={productJsonLd} /> : null}
    </>
  );
}

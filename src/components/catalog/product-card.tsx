import { useTranslations } from 'next-intl';
import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { Product } from '@/lib/content/types';
import { isOnSale, isSoldOut } from '@/lib/catalog';
import { discountPercent } from '@/lib/content/pricing';
import { Badge } from '@/components/ui/badge';
import { ContentImage } from '@/components/ui/content-image';
import { Price } from '@/components/ui/price';
import { cn } from '@/lib/cn';

/**
 * Product card. Photographs from the catalog are shot on white, so they sit on
 * a cool light "gallery plate" inside a dark steel card (lit top edge, keyline)
 * instead of being cropped into the dark UI. Nothing decorative sits on the
 * photograph: only the status badges (solid, so they stay legible), and the
 * "open" arrow lives in the price row. Hover and keyboard focus share the same lift.
 *
 * `product.salePrice` is only present while the sale is active (the catalog rules
 * resolve dates and the "Á tilboði" switch on the server), so the sale badge,
 * the discount and the struck-through price never outlive the offer.
 */
export function ProductCard({
  product,
  priority = false,
  size = 'md',
  sizes,
  className,
}: {
  product: Product;
  priority?: boolean;
  size?: 'md' | 'lg';
  sizes?: string;
  className?: string;
}) {
  const t = useTranslations();
  const image = product.images[0];
  const soldOut = isSoldOut(product);
  const sale = isOnSale(product);
  const percent = sale ? discountPercent(product.price, product.salePrice) : 0;
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col rounded-[var(--radius-card)] border border-line p-2 sm:p-2.5',
        'bg-[linear-gradient(180deg,rgb(255_255_255/0.04),transparent_40%),var(--color-ink-700)] shadow-[inset_0_1px_0_rgb(255_255_255/0.05),0_20px_40px_-30px_rgb(0_0_0/0.9)]',
        'transition-[border-color,box-shadow,translate] duration-500 ease-[var(--ease-premium)]',
        'hover:-translate-y-1.5 hover:border-accent-soft/45 hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.08),0_0_0_1px_rgb(143_184_222/0.14),0_34px_60px_-30px_rgb(91_141_184/0.5)]',
        'focus-within:border-accent-soft/45 motion-reduce:hover:translate-y-0',
        className,
      )}
      data-testid="product-card"
    >
      <div className={cn('photo-plate relative overflow-hidden rounded-[calc(var(--radius-card)-0.5rem)]', size === 'lg' ? 'aspect-square lg:aspect-[4/4.2]' : 'aspect-square')}>
        {image ? (
          <ContentImage
            image={image}
            priority={priority}
            sizes={sizes ?? '(min-width: 1280px) 22rem, (min-width: 768px) 33vw, 50vw'}
            className={cn(
              'transition-transform duration-[1400ms] ease-[var(--ease-premium)] group-hover:scale-[1.06]',
              soldOut && 'opacity-60 grayscale-[35%]',
            )}
          />
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] flex flex-wrap gap-1.5 p-2.5 sm:p-3">
          {sale ? (
            <Badge tone="sale" data-testid="badge-sale">
              {percent > 0 ? t('product.saleDiscount', { percent }) : t('product.sale')}
            </Badge>
          ) : null}
          {product.isNew ? (
            <Badge tone="solid" data-testid="badge-new">
              {t('product.new')}
            </Badge>
          ) : null}
        </div>
        {/* Sold out sits apart from the promotional badges (bottom-left), so a narrow card never stacks three pills over the photo. */}
        {soldOut || product.isDemo || product.previewUnapproved ? (
          <div className="pointer-events-none absolute bottom-0 left-0 z-[1] flex flex-wrap gap-1.5 p-2.5 sm:p-3">
            {soldOut ? (
              <Badge tone="soldOut" data-testid="badge-sold-out">
                {t('product.availability.out_of_stock')}
              </Badge>
            ) : null}
            {product.isDemo ? <Badge tone="demo">{t('common.demoBadge')}</Badge> : null}
            {product.previewUnapproved ? (
              <Badge tone="demo" data-testid="badge-preview-unapproved">
                {t('common.previewUnapprovedBadge')}
              </Badge>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-3 px-1.5 pb-1.5 pt-4 sm:px-2 sm:pb-2">
        <div className="min-w-0">
          <h3 className={cn('font-medium text-fg', size === 'lg' ? 'font-display text-2xl tracking-[-0.03em]' : 'line-clamp-2 text-base leading-snug sm:text-[1.0625rem]')}>
            <Link
              href={{ pathname: '/products/[slug]', params: { slug: product.slug } }}
              className="after:absolute after:inset-0 after:rounded-[var(--radius-card)] after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent-soft"
            >
              {product.title}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-1 text-sm text-fg-muted">{product.shortDescription}</p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3">
          <Price price={product.price} salePrice={product.salePrice} className={cn(soldOut && 'opacity-70')} />
          <span
            aria-hidden
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line text-fg-muted transition-[background-color,border-color,color] duration-500 group-focus-within:border-accent-strong group-focus-within:bg-accent-strong group-focus-within:text-white group-hover:border-accent-strong group-hover:bg-accent-strong group-hover:text-white"
          >
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: Product[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:gap-6">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}

import { useTranslations } from 'next-intl';
import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { Product } from '@/lib/content/types';
import { isOnSale } from '@/lib/catalog';
import { Badge } from '@/components/ui/badge';
import { ContentImage } from '@/components/ui/content-image';
import { Price } from '@/components/ui/price';
import { cn } from '@/lib/cn';

/**
 * Product card. Photographs from the catalog are shot on white, so they sit on
 * a light "gallery plate" inside the dark card instead of being cropped into
 * the dark UI (which made them look washed out). Badges are solid and dark so
 * they stay legible on any photograph.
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
  const soldOut = product.availability === 'out_of_stock';
  return (
    <article
      className={cn(
        'group relative flex h-full flex-col rounded-[var(--radius-card)] border border-line bg-ink-800/70 p-2.5 transition-[border-color,box-shadow,transform] duration-500 ease-[var(--ease-premium)]',
        'hover:-translate-y-1 hover:border-accent-soft/35 hover:shadow-[0_30px_60px_-30px_rgb(147_51_234/0.55)] motion-reduce:hover:translate-y-0',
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
              'transition-transform duration-[1400ms] ease-[var(--ease-premium)] group-hover:scale-[1.045]',
              soldOut && 'opacity-60 grayscale-[35%]',
            )}
          />
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-[1] flex flex-wrap gap-1.5 p-3">
          {isOnSale(product) ? <Badge tone="sale">{t('product.sale')}</Badge> : null}
          {product.isNew ? <Badge tone="solid">{t('product.new')}</Badge> : null}
          {soldOut ? <Badge tone="solid">{t('product.availability.out_of_stock')}</Badge> : null}
        </div>
        {product.isDemo ? (
          <Badge tone="demo" className="pointer-events-none absolute bottom-3 left-3 z-[1]">
            {t('common.demoBadge')}
          </Badge>
        ) : null}
        <span
          aria-hidden
          className="absolute bottom-3 right-3 z-[1] inline-flex size-9 translate-y-2 items-center justify-center rounded-full bg-ink-900/85 text-fg opacity-0 transition-[opacity,transform] duration-500 group-hover:translate-y-0 group-hover:opacity-100"
        >
          <ArrowUpRight className="size-4" />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-2 pb-2 pt-4">
        <div className="min-w-0">
          <h3 className={cn('font-medium text-fg', size === 'lg' ? 'font-display text-2xl font-normal' : 'text-[0.95rem] leading-snug')}>
            <Link
              href={{ pathname: '/products/[slug]', params: { slug: product.slug } }}
              className="after:absolute after:inset-0 after:rounded-[var(--radius-card)] after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent-soft"
            >
              {product.title}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-1 text-sm text-fg-subtle">{product.shortDescription}</p>
        </div>
        <Price price={product.price} salePrice={product.salePrice} className="mt-auto" />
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

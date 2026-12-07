import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { Product } from '@/lib/content/types';
import { isOnSale } from '@/lib/catalog';
import { Badge } from '@/components/ui/badge';
import { ContentImage } from '@/components/ui/content-image';
import { Price } from '@/components/ui/price';
import { cn } from '@/lib/cn';

export function ProductCard({ product, priority = false, className }: { product: Product; priority?: boolean; className?: string }) {
  const t = useTranslations();
  const image = product.images[0];
  const soldOut = product.availability === 'out_of_stock';
  return (
    <article className={cn('group relative flex flex-col', className)} data-testid="product-card">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] border border-line bg-ink-800">
        {image ? (
          <ContentImage
            image={image}
            priority={priority}
            sizes="(min-width: 1280px) 22rem, (min-width: 768px) 33vw, 50vw"
            className={cn(
              'transition-transform duration-[1200ms] ease-[var(--ease-premium)] group-hover:scale-[1.035]',
              soldOut && 'opacity-60 grayscale-[35%]',
            )}
          />
        ) : null}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap gap-1.5 p-3">
          {isOnSale(product) ? <Badge tone="sale">{t('product.sale')}</Badge> : null}
          {product.isNew ? <Badge tone="accent">{t('product.new')}</Badge> : null}
          {soldOut ? <Badge tone="neutral">{t('product.availability.out_of_stock')}</Badge> : null}
        </div>
        {product.isDemo ? (
          <Badge tone="demo" className="pointer-events-none absolute bottom-3 left-3">
            {t('common.demoBadge')}
          </Badge>
        ) : null}
      </div>
      <div className="mt-4 flex flex-col gap-2">
        <div className="min-w-0">
          <h3 className="text-[0.95rem] font-medium text-fg">
            <Link href={{ pathname: '/products/[slug]', params: { slug: product.slug } }} className="after:absolute after:inset-0 after:content-['']">
              {product.title}
            </Link>
          </h3>
          <p className="mt-1 line-clamp-1 text-sm text-fg-subtle">{product.shortDescription}</p>
        </div>
        <Price price={product.price} salePrice={product.salePrice} />
      </div>
    </article>
  );
}

export function ProductGrid({ products, priorityCount = 0 }: { products: Product[]; priorityCount?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-3 xl:gap-x-8">
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard product={p} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  );
}

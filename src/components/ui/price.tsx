import { useLocale, useTranslations } from 'next-intl';
import { formatIsk } from '@/lib/format';
import { discountPercent } from '@/lib/content/pricing';
import { cn } from '@/lib/cn';

/**
 * Current price, and while a sale is active (`salePrice` is only passed then) the
 * sale price first and clearly, the original price struck through after it, and
 * – with `showDiscount` – the rounded discount as a chip.
 */
export function Price({
  price,
  salePrice,
  size = 'md',
  showDiscount = false,
  className,
}: {
  price: number;
  salePrice?: number;
  size?: 'md' | 'lg';
  showDiscount?: boolean;
  className?: string;
}) {
  const locale = useLocale();
  const t = useTranslations('product');
  const onSale = salePrice !== undefined && salePrice < price;
  const main = size === 'lg' ? 'text-[2rem] leading-none tracking-[-0.03em]' : 'text-base tracking-[-0.01em]';
  if (!onSale) {
    return <p className={cn('font-semibold tabular-nums text-fg', main, className)}>{formatIsk(price, locale)}</p>;
  }
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-2.5 gap-y-1 tabular-nums', className)} data-testid="price-sale">
      <span className="sr-only">{t('salePrice')}:</span>
      <span className={cn('font-semibold text-accent-soft', main)}>{formatIsk(salePrice, locale)}</span>
      <span className="sr-only">{t('originalPrice')}:</span>
      <s className={cn('text-fg-subtle', size === 'lg' ? 'text-base' : 'text-sm')}>{formatIsk(price, locale)}</s>
      {showDiscount && discountPercent(price, salePrice) > 0 ? (
        <span className="self-center rounded-full border border-accent-soft/40 bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent-pale" data-testid="discount">
          {t('discountLabel', { percent: discountPercent(price, salePrice) })}
        </span>
      ) : null}
    </p>
  );
}

import { useLocale, useTranslations } from 'next-intl';
import { formatIsk } from '@/lib/format';
import { cn } from '@/lib/cn';

export function Price({
  price,
  salePrice,
  size = 'md',
  className,
}: {
  price: number;
  salePrice?: number;
  size?: 'md' | 'lg';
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
    <p className={cn('flex flex-wrap items-baseline gap-x-2.5 tabular-nums', className)}>
      <span className="sr-only">{t('salePrice')}:</span>
      <span className={cn('font-semibold text-accent-soft', main)}>{formatIsk(salePrice, locale)}</span>
      <span className="sr-only">{t('originalPrice')}:</span>
      <s className={cn('text-fg-subtle', size === 'lg' ? 'text-base' : 'text-sm')}>{formatIsk(price, locale)}</s>
    </p>
  );
}

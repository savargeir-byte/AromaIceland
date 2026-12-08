'use client';

import { ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { countItems } from '@/lib/bag/bag';
import { useBag } from '@/components/bag/bag-store';

export function BagButton() {
  const t = useTranslations('common');
  const { lines } = useBag();
  const count = countItems(lines);
  return (
    <Link
      href="/bag"
      aria-label={t('bagWithCount', { count })}
      className="relative inline-flex size-11 items-center justify-center rounded-full text-fg-soft transition-colors hover:bg-white/[0.08] hover:text-fg"
    >
      <ShoppingBag aria-hidden className="size-[1.15rem]" strokeWidth={1.6} />
      {count > 0 ? (
        <span
          aria-hidden
          data-testid="bag-count"
          className="absolute right-0.5 top-0.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-full bg-accent-strong px-1 text-[0.65rem] font-semibold leading-[1.1rem] text-white ring-2 ring-ink-900"
        >
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </Link>
  );
}

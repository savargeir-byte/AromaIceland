'use client';

import { useTranslations } from 'next-intl';

/** Skeleton that mirrors the catalog layout, so nothing jumps when it resolves. */
export default function Loading() {
  const t = useTranslations('common');
  return (
    <div className="container-page py-16" aria-busy="true" aria-live="polite">
      <p className="sr-only">{t('loading')}</p>
      <div className="h-14 w-72 animate-pulse rounded-full bg-ink-800" />
      <div className="mt-5 h-5 w-96 max-w-full animate-pulse rounded-full bg-ink-800/70" />
      <ul className="mt-14 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:gap-6">
        {Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="rounded-[var(--radius-card)] border border-line bg-ink-800/60 p-2.5">
            <div className="aspect-square animate-pulse rounded-[calc(var(--radius-card)-0.5rem)] bg-[linear-gradient(110deg,var(--color-ink-700),var(--color-ink-600),var(--color-ink-700))]" />
            <div className="mx-2 mt-4 h-4 w-2/3 animate-pulse rounded-full bg-ink-700" />
            <div className="mx-2 mb-3 mt-2 h-3 w-1/3 animate-pulse rounded-full bg-ink-700" />
          </li>
        ))}
      </ul>
    </div>
  );
}

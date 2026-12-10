'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { SearchDocument } from '@/lib/content/types';
import { searchDocuments } from '@/lib/catalog';
import { Badge } from '@/components/ui/badge';
import { Price } from '@/components/ui/price';
import { ContentImage } from '@/components/ui/content-image';
import { EmptyState } from './catalog';
import { buttonClasses } from '@/components/ui/button';

export function SearchView({ docs, action }: { docs: SearchDocument[]; action: string }) {
  return (
    <Suspense fallback={<SearchBody docs={docs} action={action} query="" />}>
      <WithParams docs={docs} action={action} />
    </Suspense>
  );
}

function WithParams({ docs, action }: { docs: SearchDocument[]; action: string }) {
  const q = (useSearchParams().get('term') ?? '').slice(0, 100);
  return <SearchBody docs={docs} action={action} query={q} />;
}

function SearchBody({ docs, action, query }: { docs: SearchDocument[]; action: string; query: string }) {
  const t = useTranslations('search');
  const trimmed = query.trim();
  const results = trimmed.length >= 2 ? searchDocuments(docs, trimmed) : [];
  return (
    <div>
      <form action={action} method="get" role="search" className="flex max-w-2xl items-center gap-3 rounded-full border border-line-strong bg-ink-800 p-1.5 pl-5 shadow-[inset_0_1px_0_rgb(255_255_255/0.05)] transition-[border-color,box-shadow] focus-within:border-accent-soft focus-within:shadow-[0_0_0_3px_rgb(143_184_222/0.25)]" key={query}>
        <Search aria-hidden className="size-5 shrink-0 text-accent-soft" strokeWidth={1.6} />
        <label htmlFor="search-page-input" className="sr-only">
          {t('label')}
        </label>
        <input
          id="search-page-input"
          name="term"
          type="search"
          defaultValue={query}
          minLength={2}
          maxLength={100}
          required
          className="h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-fg-subtle focus-visible:outline-none"
          data-testid="search-input"
        />
        <button type="submit" className={buttonClasses('primary', 'md')}>
          {t('submit')}
        </button>
      </form>

      <div className="mt-12" aria-live="polite">
        {trimmed.length < 2 ? (
          <p className="text-fg-muted">{t('hint')}</p>
        ) : results.length === 0 ? (
          <EmptyState title={t('empty')} hint={t('emptyHint')} />
        ) : (
          <>
            <p className="mb-6 text-sm text-fg-muted" data-testid="search-count">
              {t('results', { count: results.length, query: trimmed })}
            </p>
            <ul className="divide-y divide-line border-y border-line">
              {results.map((r) => (
                <li key={`${r.kind}-${r.id}`} className="group relative flex items-center gap-5 py-5" data-testid="search-result">
                  <div className="photo-plate relative aspect-square w-16 shrink-0 rounded-xl">
                    <ContentImage image={r.image ?? { alt: '' }} sizes="64px" decorative />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Badge tone="neutral">{t(`kinds.${r.kind}`)}</Badge>
                    <h2 className="mt-2 font-medium text-fg">
                      <Link href={r.href} className="after:absolute after:inset-0 group-hover:text-white">
                        {r.title}
                      </Link>
                    </h2>
                    <p className="mt-0.5 line-clamp-1 text-sm text-fg-subtle">{r.text}</p>
                  </div>
                  {r.price !== undefined ? <Price price={r.price} salePrice={r.salePrice} className="shrink-0" /> : null}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

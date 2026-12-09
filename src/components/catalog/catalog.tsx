'use client';

import { Suspense, useId, useRef, useTransition, type ReactNode } from 'react';
import NextLink from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, PackageSearch, SlidersHorizontal, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { Category, Product } from '@/lib/content/types';
import { AVAILABILITY_FILTERS, parseCatalogQuery, queryCatalog, SORT_OPTIONS, type AvailabilityFilter, type CatalogQuery } from '@/lib/catalog';
import { categoryTree, menuCategories, type CategoryNode } from '@/lib/content/category-tree';
import { Button, buttonClasses } from '@/components/ui/button';
import { ProductGrid } from './product-card';
import { cn } from '@/lib/cn';

type Update = (changes: Record<string, string | undefined>) => void;

interface CatalogProps {
  products: Product[];
  categories: Category[];
  /** When set (category page), the category filter is fixed and hidden. */
  fixedCategory?: string;
  /** Offers page: every product is already on sale, so the sale filter is hidden. */
  saleOnly?: boolean;
}

/**
 * Catalog listing with filtering, sorting and pagination driven by URL search
 * params. Pages stay statically generated: the server renders the default
 * listing (Suspense fallback) and the client applies URL params on hydration.
 */
export function Catalog(props: CatalogProps) {
  const fallbackQuery: CatalogQuery = { sort: 'featured', page: 1, availability: 'all', category: props.fixedCategory };
  return (
    <Suspense fallback={<CatalogBody {...props} query={fallbackQuery} />}>
      <CatalogWithParams {...props} />
    </Suspense>
  );
}

function CatalogWithParams(props: CatalogProps) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const parsed = parseCatalogQuery(searchParams);
  const query = props.fixedCategory ? { ...parsed, category: props.fixedCategory } : parsed;

  const update: Update = (changes) => {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v === undefined || v === '') next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in changes)) next.delete('page');
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  return <CatalogBody {...props} query={query} update={update} pending={pending} searchParams={searchParams.toString()} />;
}

function CatalogBody({
  products,
  categories,
  fixedCategory,
  saleOnly,
  query,
  update,
  pending = false,
  searchParams = '',
}: CatalogProps & { query: CatalogQuery; update?: Update; pending?: boolean; searchParams?: string }) {
  const t = useTranslations('catalog');
  const tc = useTranslations('common');
  const locale = useLocale();
  const result = queryCatalog(products, query, locale);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const sortId = useId();
  const activeFilters =
    (query.category && !fixedCategory ? 1 : 0) +
    (query.availability && query.availability !== 'all' ? 1 : 0) +
    (query.onSale ? 1 : 0) +
    (query.minPrice !== undefined || query.maxPrice !== undefined ? 1 : 0);

  const filters = (idPrefix: string) => (
    <FilterPanel idPrefix={idPrefix} categories={categories} fixedCategory={fixedCategory} saleOnly={saleOnly} query={query} update={update} activeFilters={activeFilters} />
  );

  return (
    <div className="grid gap-10 lg:grid-cols-[16.5rem_1fr] xl:gap-12">
      <aside className="hidden lg:block" aria-label={t('filters')}>
        <div className="filter-panel sticky top-[calc(var(--header-h)+1.5rem)] rounded-[var(--radius-card)] border border-line p-5 xl:p-6">
          {filters('desk')}
        </div>
      </aside>

      <div className="min-w-0">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-ink-800/70 px-4 py-3 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)] sm:px-5">
          <p className="text-sm font-medium text-fg-soft" role="status" aria-live="polite" data-testid="result-count">
            {t('results', { count: result.total })}
          </p>
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => dialogRef.current?.showModal()}
              className={buttonClasses('secondary', 'md', 'px-5 lg:hidden')}
              aria-haspopup="dialog"
              data-testid="open-filters"
            >
              <SlidersHorizontal aria-hidden className="size-4" />
              {t('showFilters')}
              {activeFilters > 0 ? <span className="rounded-full bg-accent-soft px-1.5 text-[0.65rem] font-semibold text-ink-900">{activeFilters}</span> : null}
            </button>
            <label htmlFor={sortId} className="sr-only sm:not-sr-only sm:text-sm sm:text-fg-muted">
              {t('sort')}
            </label>
            <select
              id={sortId}
              value={query.sort}
              disabled={!update}
              onChange={(e) => update?.({ sort: e.target.value === 'featured' ? undefined : e.target.value })}
              className="field h-11 w-auto min-w-0 max-w-full cursor-pointer rounded-full bg-ink-800 pl-4 pr-9 text-sm font-medium"
              data-testid="sort-select"
            >
              {SORT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {t(`sortOptions.${s}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div aria-busy={pending} className={cn('transition-opacity duration-300', pending && 'opacity-50')}>
          {/* Keeps the outline h1 → h2 → h3 (product card titles) without a visual heading. */}
          <h2 className="sr-only">{t('resultsHeading')}</h2>
          {result.items.length > 0 ? (
            <ProductGrid products={result.items} priorityCount={2} />
          ) : (
            <EmptyState
              title={t('empty')}
              hint={t('emptyHint')}
              action={
                activeFilters > 0 && update ? (
                  <Button
                    variant="secondary"
                    onClick={() => update({ category: undefined, availability: undefined, sale: undefined, min: undefined, max: undefined })}
                  >
                    {t('reset')}
                  </Button>
                ) : null
              }
            />
          )}
        </div>

        {result.totalPages > 1 ? <Pagination page={result.page} totalPages={result.totalPages} searchParams={searchParams} /> : null}
      </div>

      <dialog
        ref={dialogRef}
        aria-label={t('filters')}
        className="m-0 mr-auto h-dvh max-h-none w-[min(24rem,90vw)] max-w-none border-r border-line bg-ink-900 bg-[radial-gradient(90%_50%_at_0%_0%,rgb(26_46_70/0.55),transparent_70%)] open:animate-[drawer-in-left_0.45s_var(--ease-premium)] p-0 text-fg"
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
        data-testid="filters-dialog"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-[var(--header-h)] items-center justify-between border-b border-line px-6">
            <h2 className="eyebrow">{t('filters')}</h2>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="inline-flex size-10 items-center justify-center rounded-full text-fg-muted hover:bg-white/[0.06] hover:text-fg"
              aria-label={tc('close')}
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-6">{filters('mob')}</div>
          <div className="border-t border-line p-6">
            <Button className="w-full" onClick={() => dialogRef.current?.close()}>
              {t('apply')} ({result.total})
            </Button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

const AVAILABILITY_LABEL: Record<AvailabilityFilter, 'availabilityAll' | 'inStock' | 'soldOut'> = {
  all: 'availabilityAll',
  in_stock: 'inStock',
  out_of_stock: 'soldOut',
};

function FilterPanel({
  idPrefix,
  categories,
  fixedCategory,
  saleOnly,
  query,
  update,
  activeFilters,
}: {
  idPrefix: string;
  categories: Category[];
  fixedCategory?: string;
  saleOnly?: boolean;
  query: CatalogQuery;
  update?: Update;
  activeFilters: number;
}) {
  const t = useTranslations('catalog');
  const disabled = !update;
  // Parent categories with their subcategories indented below, in the editor's order.
  const flatten = (nodes: CategoryNode[], depth = 0): { slug: string; title: string; depth: number }[] =>
    nodes.flatMap((n) => [{ slug: n.slug, title: n.title, depth }, ...flatten(n.children, depth + 1)]);
  const options = [{ slug: '', title: t('allCategories'), depth: 0 }, ...flatten(categoryTree(menuCategories(categories)))];
  return (
    <div className="space-y-8 text-sm">
      {!fixedCategory ? (
        <fieldset>
          <legend className="eyebrow mb-4 text-fg-muted">{t('category')}</legend>
          <div>
            {options.map((c) => {
              const id = `${idPrefix}-cat-${c.slug || 'all'}`;
              const checked = (query.category ?? '') === c.slug;
              return (
                <div key={id} className={cn('flex items-center gap-3', c.depth > 0 && 'ml-6 border-l border-line pl-3')}>
                  <input
                    id={id}
                    type="radio"
                    name={`${idPrefix}-category`}
                    value={c.slug}
                    checked={checked}
                    disabled={disabled}
                    onChange={() => update?.({ category: c.slug || undefined })}
                    className="size-4 accent-[#5b8db8]"
                  />
                  <label
                    htmlFor={id}
                    className={cn('flex min-h-10 flex-1 cursor-pointer items-center', checked ? 'font-medium text-fg' : 'text-fg-muted hover:text-fg')}
                  >
                    {c.title}
                  </label>
                </div>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      <fieldset>
        <legend className="eyebrow mb-4 text-fg-muted">{t('availability')}</legend>
        <div>
          {AVAILABILITY_FILTERS.map((value) => {
            const id = `${idPrefix}-availability-${value}`;
            const checked = (query.availability ?? 'all') === value;
            return (
              <div key={id} className="flex items-center gap-3">
                <input
                  id={id}
                  type="radio"
                  name={`${idPrefix}-availability`}
                  value={value}
                  checked={checked}
                  disabled={disabled}
                  onChange={() => update?.({ availability: value === 'all' ? undefined : value })}
                  className="size-4 accent-[#5b8db8]"
                  data-testid={`filter-availability-${value}`}
                />
                <label
                  htmlFor={id}
                  className={cn('flex min-h-10 flex-1 cursor-pointer items-center', checked ? 'font-medium text-fg' : 'text-fg-muted hover:text-fg')}
                >
                  {t(AVAILABILITY_LABEL[value])}
                </label>
              </div>
            );
          })}
        </div>
      </fieldset>

      {!saleOnly ? (
        <fieldset>
          <legend className="eyebrow mb-4 text-fg-muted">{t('sale')}</legend>
          <Check id={`${idPrefix}-sale`} checked={!!query.onSale} disabled={disabled} onChange={(v) => update?.({ sale: v ? '1' : undefined })}>
            {t('onSale')}
          </Check>
        </fieldset>
      ) : null}

      <fieldset>
        <legend className="eyebrow mb-4 text-fg-muted">{t('price')}</legend>
        <form
          className="grid grid-cols-2 gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            update?.({ min: String(fd.get('min') ?? '') || undefined, max: String(fd.get('max') ?? '') || undefined });
          }}
          key={`${query.minPrice}-${query.maxPrice}`}
        >
          {(['min', 'max'] as const).map((k) => (
            <div key={k}>
              <label htmlFor={`${idPrefix}-${k}`} className="mb-1.5 block text-xs text-fg-muted">
                {k === 'min' ? t('priceMin') : t('priceMax')}
              </label>
              <input
                id={`${idPrefix}-${k}`}
                name={k}
                type="number"
                inputMode="numeric"
                min={0}
                step={100}
                disabled={disabled}
                defaultValue={k === 'min' ? query.minPrice : query.maxPrice}
                onBlur={(e) => e.currentTarget.form?.requestSubmit()}
                className="field h-10 tabular-nums"
              />
            </div>
          ))}
          <button type="submit" className="sr-only">
            {t('apply')}
          </button>
        </form>
      </fieldset>

      {activeFilters > 0 && update ? (
        <Button
          variant="ghost"
          size="sm"
          className="-ml-3"
          onClick={() => update({ category: undefined, availability: undefined, sale: undefined, min: undefined, max: undefined })}
        >
          <X aria-hidden className="size-4" />
          {t('reset')}
        </Button>
      ) : null}
    </div>
  );
}

function Check({
  id,
  checked,
  disabled,
  onChange,
  children,
}: {
  id: string;
  checked: boolean;
  disabled: boolean;
  onChange: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 rounded accent-[#5b8db8]"
      />
      <label htmlFor={id} className="flex min-h-10 flex-1 cursor-pointer items-center text-fg-muted hover:text-fg">
        {children}
      </label>
    </div>
  );
}

function Pagination({ page, totalPages, searchParams }: { page: number; totalPages: number; searchParams: string }) {
  const t = useTranslations('catalog');
  const pathname = usePathname();
  const hrefFor = (p: number) => {
    const sp = new URLSearchParams(searchParams);
    if (p <= 1) sp.delete('page');
    else sp.set('page', String(p));
    const qs = sp.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  const item = 'inline-flex size-11 items-center justify-center rounded-full text-sm transition-colors';
  return (
    <nav aria-label={t('pagination')} className="mt-14 flex items-center justify-center gap-2" data-testid="pagination">
      {page > 1 ? (
        <NextLink href={hrefFor(page - 1)} scroll={false} className={cn(item, 'text-fg-muted hover:bg-white/[0.06] hover:text-fg')} aria-label={t('previous')}>
          <ChevronLeft aria-hidden className="size-4" />
        </NextLink>
      ) : null}
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <NextLink
          key={p}
          href={hrefFor(p)}
          scroll={false}
          aria-label={t('page', { page: p })}
          aria-current={p === page ? 'page' : undefined}
          className={cn(
            item,
            p === page
              ? 'bg-accent-strong font-semibold text-white shadow-[0_6px_20px_-8px_rgb(91_141_184/0.8)]'
              : 'text-fg-muted hover:bg-white/[0.06] hover:text-fg',
          )}
        >
          {p}
        </NextLink>
      ))}
      {page < totalPages ? (
        <NextLink href={hrefFor(page + 1)} scroll={false} className={cn(item, 'text-fg-muted hover:bg-white/[0.06] hover:text-fg')} aria-label={t('next')}>
          <ChevronRight aria-hidden className="size-4" />
        </NextLink>
      ) : null}
    </nav>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint: string; action?: ReactNode }) {
  return (
    <div className="card-surface glow-steel flex flex-col items-center px-6 py-24 text-center" data-testid="empty-state">
      <PackageSearch aria-hidden className="size-10 text-accent-soft/80" strokeWidth={1.25} />
      <h2 className="mt-5 font-display text-2xl text-fg">{title}</h2>
      <p className="mt-2 max-w-sm text-sm text-fg-muted">{hint}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

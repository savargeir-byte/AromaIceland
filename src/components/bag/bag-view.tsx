'use client';

import { Minus, Plus, ShoppingBag, Trash2, Info } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { ImageAsset } from '@/lib/content/types';
import { bagTotal, countItems, MAX_QTY } from '@/lib/bag/bag';
import { effectivePrice } from '@/lib/catalog';
import { formatIsk } from '@/lib/format';
import { ContentImage } from '@/components/ui/content-image';
import { Button, ButtonLink } from '@/components/ui/button';
import { Price } from '@/components/ui/price';
import { allEligible, joinLines } from '@/lib/orders/form';
import { useOrderConfig } from '@/components/checkout/use-order-config';
import { useBag } from './bag-store';

export interface BagProduct {
  id: string;
  availability: string;
  slug: string;
  title: string;
  price: number;
  salePrice?: number;
  image?: ImageAsset;
}

export function BagView({ products }: { products: BagProduct[] }) {
  const t = useTranslations('bag');
  const locale = useLocale();
  const { lines, setQty, remove, clear } = useBag();
  const orderCfg = useOrderConfig();
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  // Lines for products that no longer exist are ignored (and not counted).
  const valid = lines.filter((l) => bySlug.has(l.slug));
  const total = bagTotal(valid, products);
  const orderingOn = orderCfg.status === 'ready' && orderCfg.config.enabled;
  const canOrder = orderCfg.status === 'ready' && orderCfg.config.enabled && allEligible(joinLines(valid, products), orderCfg.config.maxQtyPerLine);

  if (valid.length === 0) {
    return (
      <div className="card-surface glow-steel flex flex-col items-center px-6 py-24 text-center" data-testid="bag-empty">
        <ShoppingBag aria-hidden className="size-10 text-accent-soft/80" strokeWidth={1.25} />
        <h2 className="mt-6 font-display text-display-md text-fg">{t('empty')}</h2>
        <p className="mt-3 max-w-sm text-fg-muted">{t('emptyHint')}</p>
        <ButtonLink href="/products" className="mt-8">
          {t('continue')}
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-16">
      <div>
        <p className="mb-4 text-sm text-fg-muted" aria-live="polite">
          {t('items', { count: countItems(valid) })}
        </p>
        <ul className="divide-y divide-line border-y border-line" data-testid="bag-lines">
          {valid.map((l) => {
            const p = bySlug.get(l.slug)!;
            return (
              <li key={l.slug} className="flex gap-5 py-6" data-testid="bag-line">
                <div className="photo-plate relative aspect-square w-20 shrink-0 rounded-xl sm:w-24">
                  <ContentImage image={p.image ?? { alt: '' }} sizes="96px" decorative />
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <h2 className="font-medium text-fg">
                      <Link href={{ pathname: '/products/[slug]', params: { slug: p.slug } }} className="hover:text-white">
                        {p.title}
                      </Link>
                    </h2>
                    <Price price={p.price} salePrice={p.salePrice} className="mt-1 text-sm" />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <div className="inline-flex h-10 items-center rounded-full border border-line-strong">
                      <button
                        type="button"
                        className="inline-flex size-10 items-center justify-center text-fg-muted hover:text-fg"
                        onClick={() => setQty(l.slug, l.qty - 1)}
                        aria-label={t('decrease', { title: p.title })}
                      >
                        <Minus aria-hidden className="size-3.5" />
                      </button>
                      <label htmlFor={`bag-qty-${l.slug}`} className="sr-only">
                        {t('quantityOf', { title: p.title })}
                      </label>
                      <input
                        id={`bag-qty-${l.slug}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={MAX_QTY}
                        value={l.qty}
                        onChange={(e) => {
                          const n = Number.parseInt(e.target.value, 10);
                          if (Number.isFinite(n) && n >= 1) setQty(l.slug, n);
                        }}
                        className="w-8 bg-transparent text-center text-sm tabular-nums outline-none"
                        data-testid="bag-qty"
                      />
                      <button
                        type="button"
                        className="inline-flex size-10 items-center justify-center text-fg-muted hover:text-fg disabled:opacity-40"
                        onClick={() => setQty(l.slug, l.qty + 1)}
                        disabled={l.qty >= MAX_QTY}
                        aria-label={t('increase', { title: p.title })}
                      >
                        <Plus aria-hidden className="size-3.5" />
                      </button>
                    </div>
                    <p className="min-w-16 text-sm tabular-nums text-fg sm:w-24 sm:text-right">{formatIsk(effectivePrice(p) * l.qty, locale)}</p>
                    <button
                      type="button"
                      onClick={() => remove(l.slug)}
                      className="inline-flex size-10 items-center justify-center rounded-full text-fg-subtle hover:bg-white/[0.06] hover:text-fg"
                      aria-label={t('remove', { title: p.title })}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <Button variant="ghost" size="sm" className="mt-4 -ml-3" onClick={clear}>
          {t('clear')}
        </Button>
      </div>

      <aside aria-labelledby="bag-summary" className="card-surface h-fit p-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
        <h2 id="bag-summary" className="eyebrow text-fg-subtle">
          {t('summary')}
        </h2>
        <dl className="mt-6 space-y-3 text-sm">
          <div className="flex justify-between">
            <dt className="text-fg-muted">{t('subtotal')}</dt>
            <dd className="tabular-nums">{formatIsk(total, locale)}</dd>
          </div>
          <div className="flex justify-between border-t border-line pt-3 text-base">
            <dt className="font-medium">{t('total')}</dt>
            <dd className="font-medium tabular-nums" data-testid="bag-total">
              {formatIsk(total, locale)}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-fg-subtle">{orderingOn ? t('shippingChosenAtCheckout') : t('shippingNote')}</p>
        {canOrder ? (
          <ButtonLink href="/checkout" className="mt-6 w-full" data-testid="bag-checkout">
            {t('checkout')}
          </ButtonLink>
        ) : (
          <Button className="mt-6 w-full" disabled aria-disabled="true">
            {t('checkoutDisabled')}
          </Button>
        )}
        <p role="note" className="mt-5 flex gap-2.5 text-xs leading-relaxed text-fg-muted">
          <Info aria-hidden className="mt-0.5 size-3.5 shrink-0 text-accent-soft" />
          {orderingOn ? (canOrder ? t('orderNotice') : t('orderIneligible')) : t('demoNotice')}
        </p>
      </aside>
    </div>
  );
}

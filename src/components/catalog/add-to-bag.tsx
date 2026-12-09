'use client';

import { useState } from 'react';
import { Check, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useBag } from '@/components/bag/bag-store';
import { MAX_QTY } from '@/lib/bag/bag';
import type { Availability } from '@/lib/content/types';

export function AddToBag({ slug, title, availability }: { slug: string; title: string; availability: Availability }) {
  const t = useTranslations('product');
  const tb = useTranslations('bag');
  const { add } = useBag();
  const [qty, setQty] = useState(1);
  const [status, setStatus] = useState('');
  const disabled = availability === 'out_of_stock';

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-stretch gap-3">
        <div className="inline-flex h-12 items-center rounded-full border border-line-strong bg-ink-900/60 shadow-[inset_0_1px_2px_rgb(0_0_0/0.4)]" role="group" aria-label={t('quantity')}>
          <button
            type="button"
            className="inline-flex size-12 items-center justify-center rounded-full text-fg-muted hover:text-fg disabled:opacity-40"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={disabled || qty <= 1}
            aria-label={tb('decrease', { title })}
          >
            <Minus aria-hidden className="size-4" />
          </button>
          <label htmlFor={`qty-${slug}`} className="sr-only">
            {tb('quantityOf', { title })}
          </label>
          <input
            id={`qty-${slug}`}
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_QTY}
            value={qty}
            disabled={disabled}
            onChange={(e) => {
              const n = Number.parseInt(e.target.value, 10);
              setQty(Number.isFinite(n) ? Math.min(MAX_QTY, Math.max(1, n)) : 1);
            }}
            className="w-10 bg-transparent text-center tabular-nums outline-none"
          />
          <button
            type="button"
            className="inline-flex size-12 items-center justify-center rounded-full text-fg-muted hover:text-fg disabled:opacity-40"
            onClick={() => setQty((q) => Math.min(MAX_QTY, q + 1))}
            disabled={disabled || qty >= MAX_QTY}
            aria-label={tb('increase', { title })}
          >
            <Plus aria-hidden className="size-4" />
          </button>
        </div>
        <Button
          variant={disabled ? 'secondary' : 'primary'}
          size="lg"
          className="h-12 flex-1 text-[0.95rem] sm:min-w-56"
          disabled={disabled}
          data-testid="add-to-bag"
          onClick={() => {
            add(slug, qty);
            setStatus(t('addedToBag', { title }));
          }}
        >
          {disabled ? null : status ? <Check aria-hidden className="size-4" /> : <ShoppingBag aria-hidden className="size-4" />}
          {disabled ? t('availability.out_of_stock') : t('addToBag')}
        </Button>
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-accent-soft">
        {status}
      </p>
    </div>
  );
}

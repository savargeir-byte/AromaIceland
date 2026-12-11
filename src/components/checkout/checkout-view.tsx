'use client';

import { CheckCircle2, Info, Loader2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { currentBag, useBag } from '@/components/bag/bag-store';
import { Button, ButtonLink } from '@/components/ui/button';
import { effectivePrice } from '@/lib/catalog';
import { formatIsk } from '@/lib/format';
import { IdempotencyConflictError, OrderError, submitOrder, type OrderErrorCode, type OrderRequest, type OrderResult } from '@/lib/orders/client';
import {
  allEligible,
  emptyValues,
  estimate,
  joinLines,
  validateForm,
  type EligibleProduct,
  type FieldKey,
  type FormValues,
  type Method,
} from '@/lib/orders/form';
import { pendingKey, storedResult } from '@/lib/orders/persist';
import { useOrderConfig } from './use-order-config';

const since = (t: number) => Date.now() - t;

type Phase = { name: 'idle' } | { name: 'submitting' } | { name: 'done'; result: OrderResult; note?: string } | { name: 'error'; code: OrderErrorCode; productIds: string[] };

function Notice({ children, tone = 'info', id }: { children: ReactNode; tone?: 'info' | 'error'; id?: string }) {
  return (
    <div
      id={id}
      role={tone === 'error' ? 'alert' : 'status'}
      className={`flex gap-2.5 rounded-xl border px-4 py-3 text-sm leading-relaxed ${tone === 'error' ? 'border-red-400/40 bg-red-500/10 text-fg' : 'border-line text-fg-muted'}`}
    >
      <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-accent-soft" />
      <div>{children}</div>
    </div>
  );
}

function Message({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <div className="card-surface glow-steel flex flex-col items-center px-6 py-20 text-center" data-testid="checkout-message">
      <h2 className="font-display text-display-md text-fg">{title}</h2>
      <p className="mt-3 max-w-md text-fg-muted">{body}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>
    </div>
  );
}

export function CheckoutView({ products, ordersEmail }: { products: EligibleProduct[]; ordersEmail?: string }) {
  const t = useTranslations('checkout');
  const locale = useLocale() as 'is' | 'en';
  const cfg = useOrderConfig();
  const { lines: bagLines, clear, remove } = useBag();
  const [values, setValues] = useState<FormValues>(emptyValues);
  const [optionKey, setOptionKey] = useState<string | null>(null); // `${method}:${id}`
  const [touched, setTouched] = useState(false);
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });
  const honeypot = useRef<HTMLInputElement>(null);
  const startedAt = useRef(0);
  const idempotencyKey = useRef<string | null>(null);
  const inflight = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    startedAt.current = Date.now();
    // After a reload: the confirmation of the order just placed (its bag was emptied), and the key of
    // an order that may have been sent, so sending it again cannot create a second order.
    const saved = currentBag().length === 0 ? storedResult.load() : (storedResult.clear(), null);
    // sessionStorage exists only after hydration, so the restore cannot be the initial state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setPhase({ name: 'done', result: saved.result, note: saved.note });
    idempotencyKey.current = pendingKey.load();
  }, []);
  useEffect(() => {
    if (phase.name === 'done') doneRef.current?.focus();
    if (phase.name === 'error') errorRef.current?.focus();
  }, [phase]);

  const joined = useMemo(() => joinLines(bagLines, products), [bagLines, products]);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  if (phase.name === 'done') {
    const r = phase.result;
    return (
      <div className="card-surface glow-steel mx-auto max-w-2xl p-6 sm:p-10" data-testid="order-confirmation">
        <CheckCircle2 aria-hidden className="size-10 text-accent-soft" strokeWidth={1.25} />
        <h2 ref={doneRef} tabIndex={-1} className="mt-5 font-display text-display-md text-fg outline-none">
          {t('done.title')}
        </h2>
        <p className="mt-3 text-fg-muted">{t('done.lead')}</p>
        <p className="mt-6 text-sm text-fg-subtle">{t('done.reference')}</p>
        <p className="mt-1 font-mono text-2xl tracking-wide text-fg" data-testid="order-reference">
          {r.reference}
        </p>
        <Summary
          rows={r.lines.map((l) => ({ key: l.name, label: `${l.name} × ${l.qty}`, amount: l.lineTotalIsk }))}
          deliveryIsk={r.deliveryIsk}
          totalIsk={r.totalIsk}
          deliveryLabel={r.method === 'pickup' ? t('summary.pickup') : t('summary.delivery')}
        />
        <OrderMeta seller={cfg.status === 'ready' ? cfg.config.seller : undefined} note={r.method === 'pickup' ? phase.note : undefined} ordersEmail={ordersEmail} />
        <h3 className="eyebrow mt-8 text-fg-subtle">{t('done.nextTitle')}</h3>
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">{t('done.next')}</p>
        <p className="mt-3 text-sm leading-relaxed text-fg-muted">{t('paymentTerms')}</p>
        <ButtonLink href="/products" variant="secondary" className="mt-8" onClick={() => storedResult.clear()}>
          {t('done.continue')}
        </ButtonLink>
      </div>
    );
  }

  if (cfg.status === 'loading') {
    return (
      <p className="flex items-center justify-center gap-2 py-24 text-fg-muted" role="status">
        <Loader2 aria-hidden className="size-4 animate-spin" />
        {t('loading')}
      </p>
    );
  }
  if (cfg.status === 'error' || !cfg.config.enabled) {
    return (
      <Message title={t('unavailable.title')} body={cfg.status === 'error' ? t('unavailable.loadError') : t('unavailable.disabled')}>
        <ButtonLink href="/bag" variant="secondary">
          {t('backToBag')}
        </ButtonLink>
        <ButtonLink href="/contact" variant="ghost">
          {t('unavailable.contact')}
        </ButtonLink>
      </Message>
    );
  }

  const { config } = cfg;
  if (joined.length === 0) {
    return (
      <Message title={t('emptyTitle')} body={t('emptyBody')}>
        <ButtonLink href="/products">{t('browse')}</ButtonLink>
      </Message>
    );
  }
  if (!allEligible(joined, config.maxQtyPerLine)) {
    return (
      <Message title={t('ineligible.title')} body={t('ineligible.body', { max: config.maxQtyPerLine })}>
        <ButtonLink href="/bag" variant="secondary">
          {t('backToBag')}
        </ButtonLink>
      </Message>
    );
  }

  const choices = [
    ...config.delivery.map((o) => ({ key: `delivery:${o.id}`, method: 'delivery' as const, id: o.id, label: o.label[locale], note: o.note?.[locale], priceIsk: o.fee.priceIsk, free: o.fee.mode === 'free' })),
    ...config.pickup.map((o) => ({ key: `pickup:${o.id}`, method: 'pickup' as const, id: o.id, label: o.label[locale], note: o.note?.[locale], priceIsk: o.fee.priceIsk, free: o.fee.mode === 'free' })),
  ];
  const chosen = choices.find((c) => c.key === optionKey) ?? null;
  const method: Method | null = chosen?.method ?? null;
  const errors = validateForm(values, method, chosen?.id ?? null);
  const show = (k: FieldKey) => (touched ? errors[k] : undefined);
  const msg = (k: FieldKey) => {
    const e = show(k);
    return e ? t(`errors.${e}`) : undefined;
  };
  const est = estimate(joined, chosen?.priceIsk ?? 0);
  const submitting = phase.name === 'submitting';

  const set = <K extends keyof FormValues>(k: K, v: FormValues[K]) => setValues((s) => ({ ...s, [k]: v }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (inflight.current) return;
    setTouched(true);
    if (Object.keys(errors).length > 0 || !chosen) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    inflight.current = true;
    const note = chosen.method === 'pickup' ? chosen.note : undefined;
    idempotencyKey.current ??= crypto.randomUUID();
    pendingKey.save(idempotencyKey.current);
    storedResult.clear();
    setPhase({ name: 'submitting' });
    const send = (key: string) =>
      submitOrder({
        idempotencyKey: key,
        locale,
        items: joined.map((l) => ({ productId: l.product.id, slug: l.product.slug, qty: l.qty })),
        customer: {
          name: values.name.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          ...(chosen.method === 'delivery' ? { address: { street: values.street.trim(), postcode: values.postcode.trim(), city: values.city.trim() } } : {}),
        },
        fulfilment: { method: chosen.method, optionId: chosen.id },
        ...(values.note.trim() ? { note: values.note.trim() } : {}),
        consent: true,
        website: honeypot.current?.value ?? '',
        elapsedMs: since(startedAt.current),
      } satisfies OrderRequest);
    try {
      let result: OrderResult;
      try {
        result = await send(idempotencyKey.current);
      } catch (err) {
        if (!(err instanceof IdempotencyConflictError)) throw err;
        // A key kept from an earlier attempt (e.g. before a reload) with other details: a new order.
        idempotencyKey.current = crypto.randomUUID();
        pendingKey.save(idempotencyKey.current);
        result = await send(idempotencyKey.current);
      }
      storedResult.save({ result, note });
      pendingKey.clear();
      clear();
      setPhase({ name: 'done', result, note });
    } catch (err) {
      const oe = err instanceof OrderError ? err : new OrderError('server');
      // Retries of an unchanged request (network, rate limit, server) keep the key; a corrected request gets a new one.
      if (oe.code === 'validation' || oe.code === 'product_unavailable') {
        idempotencyKey.current = null;
        pendingKey.clear();
      }
      setPhase({ name: 'error', code: oe.code, productIds: oe.productIds });
    } finally {
      inflight.current = false;
    }
  }

  const err = phase.name === 'error' ? phase : null;
  const unavailable = err?.code === 'product_unavailable' ? joined.filter((l) => err.productIds.includes(l.product.id)) : [];

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_24rem] lg:gap-14">
      <form onSubmit={onSubmit} noValidate className="space-y-10" aria-busy={submitting} data-testid="checkout-form">
        {err && (
          <div ref={errorRef} tabIndex={-1} className="outline-none">
            <Notice tone="error">
              <p className="font-medium">{t(`errors.server.${err.code}.title`)}</p>
              <p className="mt-1 text-fg-muted">{t(`errors.server.${err.code}.body`)}</p>
              {unavailable.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {unavailable.map((l) => (
                    <li key={l.product.id} className="flex flex-wrap items-center gap-x-3">
                      <span>{l.product.title}</span>
                      <button type="button" className="text-accent-soft underline underline-offset-2" onClick={() => remove(l.product.slug)}>
                        {t('errors.removeItem')}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {err.code === 'product_unavailable' && unavailable.length === 0 && byId.size > 0 && (
                <p className="mt-2">
                  <Link href="/bag" className="text-accent-soft underline underline-offset-2">
                    {t('backToBag')}
                  </Link>
                </p>
              )}
            </Notice>
          </div>
        )}

        <fieldset className="space-y-5">
          <legend className="eyebrow text-fg-subtle">{t('contact.title')}</legend>
          <Field id="co-name" label={t('contact.name')} error={msg('name')}>
            <input id="co-name" name="name" type="text" autoComplete="name" required className="field" value={values.name} onChange={(e) => set('name', e.target.value)} {...aria('co-name', show('name'))} />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="co-email" label={t('contact.email')} error={msg('email')}>
              <input id="co-email" name="email" type="email" inputMode="email" autoComplete="email" required className="field" value={values.email} onChange={(e) => set('email', e.target.value)} {...aria('co-email', show('email'))} />
            </Field>
            <Field id="co-phone" label={t('contact.phone')} error={msg('phone')}>
              <input id="co-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required className="field" value={values.phone} onChange={(e) => set('phone', e.target.value)} {...aria('co-phone', show('phone'))} />
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-4" aria-describedby={show('option') ? 'co-option-error' : undefined}>
          <legend className="eyebrow text-fg-subtle">{t('fulfilment.title')}</legend>
          <div className="grid gap-3 sm:grid-cols-2" role="radiogroup">
            {choices.map((c) => {
              const on = c.key === optionKey;
              return (
                <label
                  key={c.key}
                  className={`card-surface flex cursor-pointer gap-3 p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-soft ${on ? 'border-accent-soft ring-1 ring-accent-soft/60' : 'hover:border-line-strong'}`}
                >
                  <input type="radio" name="fulfilment" value={c.key} checked={on} onChange={() => setOptionKey(c.key)} className="mt-1 size-4 accent-[var(--color-accent-soft)]" required />
                  <span className="min-w-0 flex-1">
                    <span className="eyebrow block text-fg-subtle">{c.method === 'delivery' ? t('fulfilment.delivery') : t('fulfilment.pickup')}</span>
                    <span className="mt-1 block font-medium text-fg">{c.label}</span>
                    {c.note && <span className="mt-1 block text-sm text-fg-muted">{c.note}</span>}
                    <span className="mt-1 block text-sm tabular-nums text-fg-muted">{c.free ? t('fulfilment.free') : formatIsk(c.priceIsk, locale)}</span>
                  </span>
                </label>
              );
            })}
          </div>
          {show('option') && (
            <p id="co-option-error" className="text-sm text-red-300">
              {t('errors.chooseOption')}
            </p>
          )}
        </fieldset>

        {method === 'delivery' && (
          <fieldset className="space-y-5">
            <legend className="eyebrow text-fg-subtle">{t('address.title')}</legend>
            <Field id="co-street" label={t('address.street')} error={msg('street')}>
              <input id="co-street" name="street" type="text" autoComplete="street-address" required className="field" value={values.street} onChange={(e) => set('street', e.target.value)} {...aria('co-street', show('street'))} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
              <Field id="co-postcode" label={t('address.postcode')} error={msg('postcode')}>
                <input id="co-postcode" name="postcode" type="text" inputMode="numeric" autoComplete="postal-code" maxLength={3} required className="field" value={values.postcode} onChange={(e) => set('postcode', e.target.value)} {...aria('co-postcode', show('postcode'))} />
              </Field>
              <Field id="co-city" label={t('address.city')} error={msg('city')}>
                <input id="co-city" name="city" type="text" autoComplete="address-level2" required className="field" value={values.city} onChange={(e) => set('city', e.target.value)} {...aria('co-city', show('city'))} />
              </Field>
            </div>
          </fieldset>
        )}

        <Field id="co-note" label={t('note.label')} hint={t('note.hint')}>
          <textarea id="co-note" name="note" rows={3} maxLength={500} className="field h-auto min-h-24 py-3" value={values.note} onChange={(e) => set('note', e.target.value)} />
        </Field>

        {/* Honeypot: invisible to people and assistive tech; bots fill it in. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Website
            <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </label>
        </div>

        <div className="space-y-3">
          <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-fg-muted">
            <input
              id="co-consent"
              type="checkbox"
              name="consent"
              checked={values.consent}
              onChange={(e) => set('consent', e.target.checked)}
              className="mt-1 size-4 shrink-0 accent-[var(--color-accent-soft)]"
              {...aria('co-consent', show('consent'))}
            />
            <span>
              {t.rich('consent', {
                link: (chunks) => (
                  <Link href="/privacy" target="_blank" className="text-accent-soft underline underline-offset-2">
                    {chunks}
                  </Link>
                ),
              })}
            </span>
          </label>
          {show('consent') && (
            <p id="co-consent-error" className="text-sm text-red-300">
              {t('errors.consent')}
            </p>
          )}
        </div>

        <div className="space-y-4">
          <Notice>
            <p className="font-medium text-fg">{t('paymentNote')}</p>
            <p className="mt-1">{t('paymentTerms')}</p>
          </Notice>
          <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={submitting} aria-disabled={submitting} data-testid="checkout-submit">
            {submitting && <Loader2 aria-hidden className="size-4 animate-spin" />}
            {submitting ? t('submitting') : t('submit')}
          </Button>
        </div>
      </form>

      <aside aria-labelledby="co-summary" className="card-surface h-fit p-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
        <h2 id="co-summary" className="eyebrow text-fg-subtle">
          {t('summary.title')}
        </h2>
        <Summary
          rows={joined.map((l) => ({ key: l.product.id, label: `${l.product.title} × ${l.qty}`, amount: effectivePrice(l.product) * l.qty }))}
          deliveryIsk={chosen ? est.deliveryIsk : null}
          totalIsk={est.total}
          deliveryLabel={method === 'pickup' ? t('summary.pickup') : t('summary.delivery')}
        />
        <p className="mt-3 text-xs text-fg-subtle">{t('summary.estimate')}</p>
        <OrderMeta seller={config.seller} note={method === 'pickup' ? chosen?.note : undefined} ordersEmail={ordersEmail} />
        <Link href="/bag" className="mt-4 inline-block text-sm text-accent-soft underline underline-offset-2">
          {t('backToBag')}
        </Link>
      </aside>
    </div>
  );
}

/** Seller details, pickup instructions and the order-questions address; every value comes from the CMS content. */
function OrderMeta({ seller, note, ordersEmail }: { seller?: { companyName: string; registrationId: string }; note?: string; ordersEmail?: string }) {
  const t = useTranslations('checkout');
  if (!seller && !note && !ordersEmail) return null;
  return (
    <div className="mt-5 space-y-2 border-t border-line pt-4 text-xs leading-relaxed text-fg-subtle" data-testid="order-meta">
      {note && (
        <p>
          <span className="font-medium text-fg-muted">{t('pickupInstructions')}</span> {note}
        </p>
      )}
      {seller && <p>{t('seller', { name: seller.companyName, id: seller.registrationId })}</p>}
      {ordersEmail && (
        <p>
          {t('orderQuestions')}{' '}
          <a href={`mailto:${ordersEmail}`} className="text-accent-soft underline underline-offset-2">
            {ordersEmail}
          </a>
        </p>
      )}
    </div>
  );
}

function aria(id: string, error?: string) {
  return error ? ({ 'aria-invalid': true, 'aria-describedby': `${id}-error` } as const) : {};
}

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string | false; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-fg">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-fg-subtle">{hint}</p>}
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

function Summary({
  rows,
  deliveryIsk,
  totalIsk,
  deliveryLabel,
}: {
  rows: { key: string; label: string; amount: number }[];
  deliveryIsk: number | null;
  totalIsk: number;
  deliveryLabel: string;
}) {
  const locale = useLocale() as 'is' | 'en';
  const t = useTranslations('checkout.summary');
  return (
    <dl className="mt-6 space-y-3 text-sm" data-testid="order-summary">
      {rows.map((r) => (
        <div key={r.key} className="flex justify-between gap-4">
          <dt className="min-w-0 text-fg-muted">{r.label}</dt>
          <dd className="shrink-0 tabular-nums">{formatIsk(r.amount, locale)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t border-line pt-3">
        <dt className="text-fg-muted">{deliveryLabel}</dt>
        <dd className="tabular-nums">{deliveryIsk === null ? t('notChosen') : deliveryIsk === 0 ? t('free') : formatIsk(deliveryIsk, locale)}</dd>
      </div>
      <div className="flex justify-between gap-4 border-t border-line pt-3 text-base">
        <dt className="font-medium">{t('total')}</dt>
        <dd className="font-medium tabular-nums" data-testid="order-total">
          {formatIsk(totalIsk, locale)}
        </dd>
      </div>
    </dl>
  );
}

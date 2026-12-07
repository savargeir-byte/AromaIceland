import type { Locale } from '@/i18n/routing';

const formatters = new Map<Locale, Intl.NumberFormat>();

/** Format whole ISK amounts: `8.900 kr.` (is) / `ISK 8,900` (en). */
export function formatIsk(amount: number, locale: Locale): string {
  let f = formatters.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(locale === 'is' ? 'is-IS' : 'en-GB', {
      style: 'currency',
      currency: 'ISK',
      currencyDisplay: locale === 'is' ? 'symbol' : 'code',
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    });
    formatters.set(locale, f);
  }
  // Normalise narrow/non-breaking spaces so output is stable in tests and copy/paste.
  return f.format(Math.round(amount)).replace(/[  ]/g, ' ');
}

export function formatDate(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'is' ? 'is-IS' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Atlantic/Reykjavik',
  }).format(new Date(iso));
}

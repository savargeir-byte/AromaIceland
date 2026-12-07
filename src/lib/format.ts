import type { Locale } from '@/i18n/routing';

/**
 * Format whole ISK amounts: `8.900 kr.` (is) / `ISK 8,900` (en).
 *
 * Implemented without Intl on purpose: browsers ship different ICU locale data
 * (e.g. some builds format is-IS as "kr. 8,900"), which would also cause
 * server/client hydration mismatches. ISK has no minor unit.
 */
export function formatIsk(amount: number, locale: Locale): string {
  const n = Math.round(Math.abs(amount));
  const sep = locale === 'is' ? '.' : ',';
  const grouped = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
  const sign = amount < 0 ? '-' : '';
  return locale === 'is' ? `${sign}${grouped} kr.` : `${sign}ISK ${grouped}`;
}

export function formatDate(iso: string, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'is' ? 'is-IS' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Atlantic/Reykjavik',
  }).format(new Date(iso));
}

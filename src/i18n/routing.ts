import { defineRouting } from 'next-intl/routing';

export const locales = ['is', 'en'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'is';

/**
 * Localized pathnames. Internal route names (keys) are English; the public URL
 * segment is translated per locale. Product and category slugs are shared
 * across locales so language switching can always preserve the current page.
 */
export const pathnames = {
  '/': '/',
  '/products': { is: '/vorur', en: '/products' },
  /** Every product whose sale is active right now (automatic; no category to maintain). */
  '/offers': { is: '/tilbod', en: '/offers' },
  '/products/[slug]': { is: '/vorur/[slug]', en: '/products/[slug]' },
  '/categories/[slug]': { is: '/flokkar/[slug]', en: '/categories/[slug]' },
  '/search': { is: '/leit', en: '/search' },
  '/about': { is: '/um-okkur', en: '/about' },
  '/contact': { is: '/hafa-samband', en: '/contact' },
  '/faq': { is: '/algengar-spurningar', en: '/faq' },
  '/delivery': { is: '/afhending', en: '/delivery' },
  '/payment': { is: '/greidslur', en: '/payment' },
  '/terms': { is: '/skilmalar', en: '/terms' },
  '/privacy': { is: '/personuvernd', en: '/privacy' },
  '/cookies': { is: '/vafrakokur', en: '/cookies' },
  '/bag': { is: '/innkaupapoki', en: '/bag' },
  '/checkout': { is: '/pontun', en: '/checkout' },
} as const;

export type AppPathname = keyof typeof pathnames;

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: 'always',
  pathnames,
  // hreflang alternates are emitted in page <head> metadata instead of Link headers.
  alternateLinks: false,
});

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (locales as readonly string[]).includes(value);
}

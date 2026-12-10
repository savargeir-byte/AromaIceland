/**
 * Privacy-safe page classification (M10.4), shared by the anonymous edge page counter and the
 * consented GA4 page views. Only a coarse page TYPE and the locale ever leave the browser or reach a
 * database: product, category and search URLs (which can reveal what someone is shopping for) are
 * reduced to a placeholder path, and query strings and fragments are always dropped.
 */

export type PageType = 'home' | 'category' | 'product' | 'checkout' | 'cart' | 'contact' | 'page' | 'legal' | 'search' | 'other' | 'notfound';

export interface PageClass {
  pageType: PageType;
  locale: 'is' | 'en';
  /** Path safe to send to analytics: no slug, no query, no fragment. */
  safePath: string;
}

const SECTIONS: Record<string, PageType> = {
  vorur: 'category',
  products: 'category',
  tilbod: 'category',
  offers: 'category',
  flokkar: 'category',
  categories: 'category',
  leit: 'search',
  search: 'search',
  innkaupapoki: 'cart',
  bag: 'cart',
  pontun: 'checkout',
  checkout: 'checkout',
  'hafa-samband': 'contact',
  contact: 'contact',
  'um-okkur': 'page',
  about: 'page',
  'algengar-spurningar': 'page',
  faq: 'page',
  afhending: 'page',
  delivery: 'page',
  greidslur: 'page',
  payment: 'page',
  skilmalar: 'legal',
  terms: 'legal',
  personuvernd: 'legal',
  privacy: 'legal',
  vafrakokur: 'legal',
  cookies: 'legal',
};

/** Sections whose sub-paths identify a product or category: the slug is replaced. */
const DETAIL: Record<string, PageType> = { vorur: 'product', products: 'product', flokkar: 'category', categories: 'category' };

/** Classify a public page path (`/is/...` or `/en/...`). Null for anything that is not a locale page. */
export function classifyPage(pathname: string, notFound = false): PageClass | null {
  const m = /^\/(is|en)(?:\/([^/?#]*)(\/[^?#]*)?)?\/?$/.exec(pathname);
  if (!m) return null;
  const locale = m[1] as 'is' | 'en';
  const section = (m[2] ?? '').toLowerCase();
  const rest = m[3] && m[3] !== '/' ? m[3] : '';
  if (notFound) return { pageType: 'notfound', locale, safePath: `/${locale}/404` };
  if (!section) return { pageType: 'home', locale, safePath: `/${locale}` };
  const detail = DETAIL[section];
  if (rest && detail) return { pageType: detail, locale, safePath: `/${locale}/${section}/item` };
  const type = SECTIONS[section];
  if (!type) return { pageType: 'other', locale, safePath: `/${locale}/other` };
  // Checkout sub-steps (e.g. the confirmation page) keep only the section.
  return { pageType: type, locale, safePath: `/${locale}/${section}` };
}

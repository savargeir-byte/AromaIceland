/**
 * Cookie consent + Google Analytics 4 with Google Consent Mode v2 in "Basic" mode (M10.4).
 *
 * Basic mode means the Google tag is not loaded at all, and nothing is requested from Google, until
 * the visitor accepts. Rejecting (or never answering) keeps it that way. After acceptance the tag is
 * loaded with a consent update; withdrawing later stops measurement and deletes the `_ga*` cookies.
 * Only the analytics_storage signal is ever granted: ad storage, ad user data and ad
 * personalization stay denied, Google signals and ad personalization are switched off, and no
 * personal or order data is sent. GA4 "enhanced measurement" reads the address bar on its own
 * (first page view, history page changes, site search), so the page fields are overridden with
 * `gtag('set')` before the config and again before every history change: a sanitized URL (no
 * product/category slug, no query, no search term), a generic title and an origin-only referrer
 * (src/lib/analytics/page-type.ts). The search box uses `term`, not one of GA's site-search
 * parameters (q, s, search, query, keyword), so a search term is never picked up either.
 *
 * Everything here is plain functions over small structural interfaces so it can be unit tested
 * without a browser. The measurement id is edited in the CMS and fetched at runtime from
 * /api/analytics-config (fallback: the build-time NEXT_PUBLIC_GA4_ID); with no id analytics is off.
 */

export const CONSENT_KEY = 'aroma-consent';
/** The choice is asked again after 12 months. */
export const CONSENT_MAX_AGE_MS = 365 * 24 * 60 * 60 * 1000;
/** Event the footer/cookies page dispatches to reopen the banner. */
export const CONSENT_OPEN_EVENT = 'aroma:consent-open';

export type ConsentChoice = 'granted' | 'denied';

/** A GA4 measurement id looks like `G-XXXXXXXXXX`. Anything else counts as "not configured". */
export function parseGa4Id(raw: string | undefined | null): string | null {
  const id = raw?.trim();
  return id && /^G-[A-Z0-9]{6,12}$/.test(id) ? id : null;
}

export function readConsent(
  storage: { getItem(key: string): string | null } | null,
  now: number = Date.now(),
): ConsentChoice | null {
  try {
    const raw = storage?.getItem(CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { v?: number; choice?: string; at?: number };
    if (parsed.v !== 1 || (parsed.choice !== 'granted' && parsed.choice !== 'denied') || typeof parsed.at !== 'number') return null;
    if (now - parsed.at > CONSENT_MAX_AGE_MS || parsed.at > now + 60_000) return null;
    return parsed.choice;
  } catch {
    return null;
  }
}

export function writeConsent(
  storage: { setItem(key: string, value: string): void } | null,
  choice: ConsentChoice,
  now: number = Date.now(),
): void {
  try {
    storage?.setItem(CONSENT_KEY, JSON.stringify({ v: 1, choice, at: now }));
  } catch {
    /* storage blocked: the choice simply is not remembered */
  }
}

/** The subset of `window` the Google tag bootstrap touches. */
export interface GtagWindow {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
  [key: string]: unknown;
}

export interface GtagDocument {
  cookie: string;
  head: { appendChild(node: unknown): unknown };
  createElement(tag: 'script'): { async: boolean; src: string; id: string };
  getElementById(id: string): unknown;
}

import { classifyPage } from '@/lib/analytics/page-type';

export const GTAG_SCRIPT_ID = 'ga4-gtag';

export interface GaPageFields {
  page_location: string;
  page_title: string;
  page_referrer: string;
}

/** The only page fields GA4 ever gets: page type and locale, never the real path, query or title. */
export function gaPageFields(origin: string, pathname: string, referrer: string): GaPageFields {
  const page = classifyPage(pathname);
  let ref = '';
  try {
    ref = referrer ? `${new URL(referrer).origin}/` : '';
  } catch {
    ref = '';
  }
  return {
    page_location: `${origin}${page ? page.safePath : '/other'}`,
    page_title: `Aroma Iceland - ${page ? page.pageType : 'other'}`,
    page_referrer: ref,
  };
}
export const GTAG_SRC = 'https://www.googletagmanager.com/gtag/js?id=';

/** Load and configure GA4 after consent. Safe to call more than once (the script is added once). */
export function loadGa4(id: string, win: GtagWindow, doc: GtagDocument, page: GaPageFields): void {
  const layer = (win.dataLayer = win.dataLayer ?? []);
  if (!win.gtag) {
    win.gtag = function gtag() {
      // gtag.js expects the `arguments` object itself on the data layer, not an array.
      // eslint-disable-next-line prefer-rest-params
      layer.push(arguments);
    };
  }
  const gtag = win.gtag;
  win[`ga-disable-${id}`] = false;
  // Consent Mode v2: default denied for every signal, then grant analytics only.
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
  });
  gtag('consent', 'update', { analytics_storage: 'granted' });
  gtag('set', 'ads_data_redaction', true);
  // Before the config, so the automatic page view and every later event carry sanitized fields.
  gtag('set', page);
  gtag('js', new Date());
  gtag('config', id, { ...page, allow_google_signals: false, allow_ad_personalization_signals: false });
  if (doc.getElementById(GTAG_SCRIPT_ID)) return;
  const script = doc.createElement('script');
  script.id = GTAG_SCRIPT_ID;
  script.async = true;
  script.src = `${GTAG_SRC}${encodeURIComponent(id)}`;
  doc.head.appendChild(script);
}

/** Names of the cookies GA4 sets (`_ga`, `_ga_<container>`, `_gid`, `_gat*`). */
export const GA_COOKIE = /^(_ga(_[A-Z0-9]+)?|_gid|_gat.*)$/;

/** Stop measurement and remove the analytics cookies (on reject and when consent is withdrawn). */
export function revokeGa4(id: string | null, win: GtagWindow, doc: { cookie: string }, hostname: string): void {
  if (id) win[`ga-disable-${id}`] = true;
  if (win.gtag) win.gtag('consent', 'update', { analytics_storage: 'denied' });
  const names = doc.cookie
    .split(';')
    .map((c) => (c.split('=')[0] ?? '').trim())
    .filter((n) => GA_COOKIE.test(n));
  const parts = hostname.split('.');
  const domains = ['', hostname];
  for (let i = 0; i < parts.length - 1; i += 1) domains.push(`.${parts.slice(i).join('.')}`);
  for (const name of names) {
    for (const domain of domains) {
      doc.cookie = `${name}=; Max-Age=0; Path=/${domain ? `; Domain=${domain}` : ''}`;
    }
  }
}

/** History API surface the route watcher patches. */
export interface GaHistory {
  pushState(data: unknown, unused: string, url?: string | URL | null): void;
  replaceState(data: unknown, unused: string, url?: string | URL | null): void;
  [key: string]: unknown;
}

/**
 * Re-set the sanitized page fields before every client-side route change. GA4's history page view
 * fires right after pushState/replaceState, so the new values must be in place first. Patched once.
 */
export function watchGaRoutes(win: GtagWindow, history: GaHistory, location: { origin: string; href: string }): void {
  if (history.__aromaGa) return;
  history.__aromaGa = true;
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = history[method];
    history[method] = function patched(this: unknown, data: unknown, unused: string, url?: string | URL | null) {
      try {
        if (url != null && win.gtag) {
          const next = new URL(String(url), location.href);
          win.gtag('set', gaPageFields(location.origin, next.pathname, location.origin));
        }
      } catch {
        /* never block navigation */
      }
      return original.call(this, data, unused, url);
    };
  }
}

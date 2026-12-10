/**
 * Cookie consent + Google Analytics 4 with Google Consent Mode v2 in "Basic" mode (M10.4).
 *
 * Basic mode means the Google tag is not loaded at all, and nothing is requested from Google, until
 * the visitor accepts. Rejecting (or never answering) keeps it that way. After acceptance the tag is
 * loaded with a consent update; withdrawing later stops measurement and deletes the `_ga*` cookies.
 * Only the analytics_storage signal is ever granted: ad storage, ad user data and ad
 * personalization stay denied, Google signals and ad personalization are switched off, and no
 * personal or order data is sent. Page views are sent by this module, exactly one per page (first
 * load and every client-side route change, deduplicated by path), with sanitized fields: no
 * product/category slug, no query, no search term, a generic title and an origin-only referrer
 * (src/lib/analytics/page-type.ts). GA4 "enhanced measurement" reads the real address bar on its
 * own (its history page views were seen sending real product paths), so a transport guard
 * (guardGaTransport) sits in front of every GA4 collect request: it drops the request unless consent
 * is granted at that moment (so events queued before a withdrawal are never sent after it), drops
 * automatic page views, rewrites dl/dt/dr to the sanitized values and strips search terms. The
 * search box uses `term`, not one of GA's site-search parameters, so no search term is picked up.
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
export function loadGa4(id: string, win: GtagWindow, doc: GtagDocument, page: GaPageFields, path: string): void {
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
  gtag('config', id, { ...page, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  sendGaPageView(win, page, path);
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
  delete win[LAST_PATH];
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

/** Window key holding the path of the last page view sent (dedupe). */
const LAST_PATH = '__aromaGaPath';
/** Event parameter marking our own page views; the transport guard drops every other page_view and strips it. */
export const GA_PV_MARK = 'aroma_pv';

/** One sanitized page view per path: a repeat for the same path (query/hash change, re-render, re-accept) is skipped. */
export function sendGaPageView(win: GtagWindow, page: GaPageFields, path: string): boolean {
  if (!win.gtag || win[LAST_PATH] === path) return false;
  win[LAST_PATH] = path;
  win.gtag('set', page);
  win.gtag('event', 'page_view', { ...page, [GA_PV_MARK]: '1' });
  return true;
}

/**
 * Send a sanitized page view after every client-side route change (pushState/replaceState and
 * back/forward). Only a new path counts, so Next.js replaceState calls for query changes or scroll
 * restoration never add page views. Patched once; never blocks navigation.
 */
export function watchGaRoutes(
  win: GtagWindow & { addEventListener?(type: 'popstate', fn: () => void): void },
  history: GaHistory,
  location: { origin: string; pathname: string },
): void {
  if (history.__aromaGa) return;
  history.__aromaGa = true;
  const check = () => {
    try {
      sendGaPageView(win, gaPageFields(location.origin, location.pathname, location.origin), location.pathname);
    } catch {
      /* never block navigation */
    }
  };
  for (const method of ['pushState', 'replaceState'] as const) {
    const original = history[method];
    history[method] = function patched(this: unknown, data: unknown, unused: string, url?: string | URL | null) {
      const result = original.call(this, data, unused, url);
      check();
      return result;
    };
  }
  win.addEventListener?.('popstate', check);
}

/** GA4 collect endpoints (any region). */
const GA_COLLECT = /^https:\/\/([a-z0-9-]+\.)?(google-analytics\.com|analytics\.google\.com)\/g\/collect/;

/**
 * Privacy filter for one GA4 collect request (URL query = shared + single event, body = one event
 * per line). Returns null to drop it. Page fields become the sanitized values, search terms are
 * removed, and any page_view not sent by sendGaPageView (GA's automatic history page views) is
 * dropped; our marker is stripped before sending.
 */
export function sanitizeCollect(url: string, body: string | null, origin: string): { url: string; body: string | null } | null {
  const clean = (p: URLSearchParams): boolean => {
    const dl = p.get('dl');
    if (dl !== null) {
      let path = '/';
      try {
        path = new URL(dl).pathname;
      } catch {
        /* keep the fallback */
      }
      const f = gaPageFields(origin, path, p.get('dr') ?? '');
      p.set('dl', f.page_location);
      p.set('dt', f.page_title);
    } else if (p.has('dt')) p.delete('dt');
    if (p.has('dr')) {
      const dr = p.get('dr') ?? '';
      let ref = '';
      try {
        ref = dr ? `${new URL(dr).origin}/` : '';
      } catch {
        ref = '';
      }
      p.set('dr', ref);
    }
    for (const k of [...p.keys()]) if (/search_term|^ep\.(q|s|term|query|keyword|search)$/.test(k)) p.delete(k);
    const ours = p.has(`ep.${GA_PV_MARK}`) || p.has(`epn.${GA_PV_MARK}`);
    p.delete(`ep.${GA_PV_MARK}`);
    p.delete(`epn.${GA_PV_MARK}`);
    return p.get('en') !== 'page_view' || ours;
  };
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  const lines = (body ?? '').split('\n').filter(Boolean);
  if (!lines.length) {
    return clean(u.searchParams) ? { url: u.toString(), body } : null;
  }
  clean(u.searchParams);
  const kept = lines.map((l) => new URLSearchParams(l)).filter(clean).map((p) => p.toString());
  return kept.length ? { url: u.toString(), body: kept.join('\n') } : null;
}

/** The parts of `window` the transport guard wraps. */
export interface GaTransportWindow {
  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
  navigator?: { sendBeacon?: (url: string | URL, data?: BodyInit | null) => boolean };
  [key: string]: unknown;
}

/**
 * Put sanitizeCollect in front of the transports gtag.js uses (fetch and sendBeacon), and drop every
 * collect request while `granted()` is false. Other requests pass through untouched. Installed once.
 */
export function guardGaTransport(win: GaTransportWindow, origin: string, granted: () => boolean): void {
  if (win.__aromaGaGuard) return;
  win.__aromaGaGuard = true;
  const filter = (url: string, body: unknown): { url: string; body: string | null } | null | undefined => {
    if (!GA_COLLECT.test(url)) return undefined;
    if (!granted()) return null;
    return sanitizeCollect(url, typeof body === 'string' ? body : null, origin);
  };
  const originalFetch = win.fetch;
  if (originalFetch) {
    win.fetch = function guardedFetch(input: RequestInfo | URL, init?: RequestInit) {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const r = filter(url, init?.body);
      if (r === undefined) return originalFetch.call(this, input, init);
      if (r === null) return Promise.resolve(new Response(null, { status: 204 }));
      return originalFetch.call(this, r.url, { ...init, ...(r.body !== null ? { body: r.body } : {}) });
    };
  }
  const nav = win.navigator;
  const originalBeacon = nav?.sendBeacon;
  if (nav && originalBeacon) {
    nav.sendBeacon = function guardedBeacon(url: string | URL, data?: BodyInit | null) {
      const r = filter(String(url), data);
      if (r === undefined) return originalBeacon.call(this, url, data);
      if (r === null) return true;
      return originalBeacon.call(this, r.url, r.body ?? data);
    };
  }
}

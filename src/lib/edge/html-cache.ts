/**
 * Edge HTML cache for the custom domain (Workers Free: 10 ms CPU per request, and a burst of cold
 * isolates answers 503 / error 1102 even for cached pages). Served from the colo's Cache API
 * (`caches.default`), so a hit costs almost no CPU and does not start the Next.js server.
 *
 * Active only when the request's host is NOT a platform host (*.workers.dev has no Cache API) and
 * only for anonymous, query-less GET/HEAD requests of public locale pages. The bag, checkout and
 * search pages are static shells (cart, order config and search run in the browser; prices are
 * recomputed by the order API), so they are cached like any page: sending them through Next.js
 * on every visit caused error 1102 (P0 2026-12-10). The RSC payload of a client-side navigation
 * (`RSC: 1`, `?_rsc=` only) is cached the same way, keyed additionally by a hash of the router
 * headers it depends on (rscVariant), so a forged `_rsc` cannot store a payload for other
 * visitors. Also cached: /robots.txt and /sitemap.xml (generated per request, 130-150 ms CPU), and
 * the 404 page of an anonymous query-less GET anywhere outside /api, /studio, /_next, /_img and /media
 * (Next renders it `private, no-store` at 150-500 ms CPU, and scanners request the same
 * /wp-login.php, /security.txt etc. over and over; P0 1102 2026-12-11). A 404 depends only on the
 * path, so it is stored like a page and orphaned by the same generation when content is published.
 * Catalog listing pages `?page=2`..`?page=999` (alone, or before `_rsc`) are cached per page
 * number: Googlebot walks them and each was a full render (20-130 ms CPU; P0 1102 2026-12-11).
 * Never cached: draft preview, any other
 * query string, /api/**, assets, other error responses, responses that set cookies (except the next-intl
 * NEXT_LOCALE cookie, which is stripped before storing and rebuilt on a hit from the path's
 * locale: identical to what the origin sets), `private` / `no-store` responses.
 *
 * Purge: there is no purge-by-tag on Workers Free. Entries are keyed by a per-host GENERATION. A
 * CMS revalidation call bumps the generation in the colo that receives it (bumpGeneration), which
 * orphans every entry of that host there at once. With a GLOBAL generation (deps.globalGeneration:
 * the deploy version plus the newest Next.js tag revalidation in D1, so every colo sees a CMS
 * change or a deploy within GLOBAL_MEMO_MS) entries live up to EDGE_MAX_TTL_SECONDS: after
 * EDGE_FRESH_SECONDS a hit is still served at once and refreshed in the background
 * (stale-while-revalidate), so a quiet page does not go cold and send every visitor through
 * Next.js (10-100 ms CPU on a cold isolate, error 1102; P0 2026-12-10). Time-based changes (a sale
 * or announcement ending) are therefore shown late by at most one stale view per page and colo;
 * prices are recomputed by the order API anyway. Without a global generation entries live at most
 * EDGE_TTL_SECONDS and other colos converge within that. The noindex headers etc. are stored with
 * the response, so they are served unchanged.
 *
 * Pure of Cloudflare types (structural interfaces below) so the decision logic is unit-tested.
 */

export const EDGE_TTL_SECONDS = 300;
export const EDGE_FRESH_SECONDS = 600;
export const EDGE_MAX_TTL_SECONDS = 86_400;
/** Must exceed EDGE_MAX_TTL_SECONDS: a generation pointer outlives every entry stored under the previous one. */
export const GENERATION_TTL_SECONDS = 2 * EDGE_MAX_TTL_SECONDS;
const GENERATION_MEMO_MS = 5_000;
const GLOBAL_MEMO_MS = 15_000;
const GENERATION_PATH = '/__edge-generation';
const GLOBAL_GENERATION_PATH = '/__edge-global-generation';
const STORED_AT = 'x-edge-stored-at';
const ORIGINAL_CC = 'x-edge-origin-cache-control';
const ORIGINAL_VARY = 'x-edge-origin-vary';
const LOCALE_COOKIE = 'NEXT_LOCALE';
/** GA4 cookies (src/lib/consent.ts GA_COOKIE), set only after consent. */
const GA_COOKIE = /^(_ga(_[A-Z0-9]+)?|_gid|_gat.*)$/;

const PLATFORM_HOSTS = /(?:^|\.)(?:workers\.dev|pages\.dev)$/i;
const PUBLIC_PAGE = /^\/(?:is|en)(?:\/[^?#]*)?$/;
const BYPASS_REQUEST_HEADERS = ['authorization', 'range', 'x-prerender-revalidate', 'x-middleware-prefetch'];
const RSC_HEADERS = ['rsc', 'next-router-state-tree', 'next-router-prefetch', 'next-router-segment-prefetch', 'next-url'];
/** The router headers an RSC payload depends on (Next.js hashes the same ones into `_rsc`). */
const RSC_VARIANT_HEADERS = ['next-router-prefetch', 'next-router-segment-prefetch', 'next-router-state-tree', 'next-url'];
const RSC_QUERY = /^\?(?:page=([2-9]|[1-9]\d{1,2})&)?_rsc=[A-Za-z0-9_-]{1,64}$/;
/** A catalog listing page (`?page=2`..`?page=999`, nothing else): crawlers walk these, each a full render. */
const PAGE_QUERY = /^\?page=([2-9]|[1-9]\d{1,2})$/;
/** Generated files cached like pages, with the content type they must have. */
const FILES: Readonly<Record<string, string>> = { '/robots.txt': 'text/plain', '/sitemap.xml': 'application/xml' };
/** Never answered from the cache, not even a 404. */
const NEVER = /^\/(?:api|studio|_next|_img|media|__edge)(?:\/|$)/i;
const STATUS = 'x-edge-status';

/** html/rsc: a public locale page; file: robots.txt or sitemap.xml; missing: any other path, its 404 only. */
export type EdgeKind = 'html' | 'rsc' | 'file' | 'missing';

/** True on a hostname where the Cache API actually stores things (not workers.dev / pages.dev / localhost). */
export function edgeCacheHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h.includes('.') && !PLATFORM_HOSTS.test(h) && h !== 'localhost' && !h.endsWith('.localhost') && !/^\d{1,3}(\.\d{1,3}){3}$/.test(h) && !h.startsWith('[');
}

interface HeadersLike {
  get(name: string): string | null;
  has(name: string): boolean;
}

/**
 * `null` = no Cookie header at all. Cookie pairs other than NEXT_LOCALE and the consented GA4
 * cookies (which never change what the server renders) make a request non-anonymous: draft mode,
 * preview session, anything else.
 */
export function isAnonymousCookieHeader(cookie: string | null): boolean {
  if (cookie === null || cookie.trim() === '') return true;
  return cookie.split(';').every((pair) => {
    const name = pair.trim().split('=')[0] ?? '';
    return name === LOCALE_COOKIE || name === '' || GA_COOKIE.test(name);
  });
}

export interface RequestFacts {
  method: string;
  url: string;
  headers: HeadersLike;
}

/** What the edge cache may answer (see EdgeKind), or nothing. */
export function edgeRequestKind(req: RequestFacts): EdgeKind | null {
  if (req.method !== 'GET' && req.method !== 'HEAD') return null;
  let url: URL;
  try {
    url = new URL(req.url);
  } catch {
    return null;
  }
  if (!edgeCacheHost(url.hostname) || url.hash !== '' || url.pathname.includes('//') || NEVER.test(url.pathname)) return null;
  if (!isAnonymousCookieHeader(req.headers.get('cookie'))) return null;
  if (BYPASS_REQUEST_HEADERS.some((h) => req.headers.has(h))) return null;
  const page = PUBLIC_PAGE.test(url.pathname);
  if (req.headers.get('rsc') === '1') return page && RSC_QUERY.test(url.search) ? 'rsc' : null;
  if ((url.search !== '' && !(page && PAGE_QUERY.test(url.search))) || RSC_HEADERS.some((h) => req.headers.has(h))) return null;
  return page ? 'html' : url.pathname in FILES ? 'file' : 'missing';
}

/** Whether this request may be answered from / stored in the edge cache. */
export function isEdgeCacheableRequest(req: RequestFacts): boolean {
  return edgeRequestKind(req) !== null;
}

/** Hash of the router headers an RSC payload depends on, part of its cache key. */
export async function rscVariant(headers: HeadersLike): Promise<string> {
  const raw = RSC_VARIANT_HEADERS.map((h) => headers.get(h) ?? '').join('\n');
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(raw));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The locale a public path belongs to, as next-intl would resolve it. */
export function pathLocale(pathname: string): 'is' | 'en' | null {
  return pathname === '/is' || pathname.startsWith('/is/') ? 'is' : pathname === '/en' || pathname.startsWith('/en/') ? 'en' : null;
}

/** Set-Cookie values of a response (Headers#getSetCookie where available). */
function setCookies(headers: Headers): string[] {
  const h = headers as Headers & { getSetCookie?: () => string[] };
  if (typeof h.getSetCookie === 'function') return h.getSetCookie();
  const v = headers.get('set-cookie');
  return v ? [v] : [];
}

/**
 * Whether a response may be stored. Only the NEXT_LOCALE cookie (for the path's own locale) is
 * tolerated. A 404 HTML page (html/missing) is stored although Next marks it `private, no-store`:
 * the request was anonymous, so it holds nothing personal.
 */
export function isEdgeCacheableResponse(res: Response, pathname: string, kind: EdgeKind = 'html'): boolean {
  const type = kind === 'rsc' ? 'text/x-component' : kind === 'file' ? FILES[pathname] : 'text/html';
  const notFound = res.status === 404 && (kind === 'html' || kind === 'missing');
  if (!type || !(notFound || (res.status === 200 && kind !== 'missing'))) return false;
  if (!(res.headers.get('content-type') ?? '').toLowerCase().startsWith(type)) return false;
  if (!notFound && /(?:^|[ ,])(?:private|no-store|no-cache)(?:[ ,=]|$)/i.test(res.headers.get('cache-control') ?? '')) return false;
  const locale = pathLocale(pathname);
  const cookies = setCookies(res.headers);
  return cookies.every((c) => {
    const [name, value] = (c.split(';')[0] ?? '').trim().split('=');
    return name === LOCALE_COOKIE && value === locale;
  });
}

export interface CacheLike {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

export interface EdgeCacheDeps {
  cache: CacheLike | null | undefined;
  /** Keeps the store alive after the response is returned (ctx.waitUntil). */
  background: (work: Promise<unknown>) => void;
  now?: () => number;
  log?: (message: string) => void;
  /** Deploy version + newest tag revalidation (src/lib/edge/entry.ts); null = not available (short TTL). */
  globalGeneration?: () => Promise<string | null>;
}

const memoOf = new Map<string, { gen: string; at: number }>();
const globalMemoOf = new Map<string, { gen: string | null; at: number }>();

function generationRequest(origin: string): Request {
  return new Request(`${origin}${GENERATION_PATH}`);
}

async function readGeneration(cache: CacheLike, origin: string, now: number): Promise<string> {
  const memo = memoOf.get(origin);
  if (memo && now - memo.at < GENERATION_MEMO_MS) return memo.gen;
  const hit = await cache.match(generationRequest(origin));
  const gen = hit ? (await hit.text()).slice(0, 32) : '0';
  memoOf.set(origin, { gen, at: now });
  return gen;
}

/**
 * Orphans every cached page of this host in the current colo (CMS revalidation). Returns false when
 * there is no usable Cache API (workers.dev, tests without one).
 */
export async function bumpGeneration(cache: CacheLike | null | undefined, requestUrl: string, now: number = Date.now()): Promise<boolean> {
  const url = new URL(requestUrl);
  if (!cache || !edgeCacheHost(url.hostname)) return false;
  const gen = String(now);
  await cache.put(generationRequest(url.origin), new Response(gen, { headers: { 'Cache-Control': `public, max-age=${GENERATION_TTL_SECONDS}` } }));
  memoOf.set(url.origin, { gen, at: now });
  globalMemoOf.delete(url.origin);
  return true;
}

/** The global generation, read at most every GLOBAL_MEMO_MS per isolate and per colo (Cache API copy). */
async function readGlobalGeneration(cache: CacheLike, origin: string, now: number, source: () => Promise<string | null>): Promise<string | null> {
  const memo = globalMemoOf.get(origin);
  if (memo && now - memo.at < GLOBAL_MEMO_MS) return memo.gen;
  const pointer = new Request(`${origin}${GLOBAL_GENERATION_PATH}`);
  const hit = await cache.match(pointer);
  let gen = hit ? (await hit.text()).slice(0, 96) || null : undefined;
  if (gen === undefined) {
    gen = await source();
    if (gen) await cache.put(pointer, new Response(gen, { headers: { 'Cache-Control': `public, max-age=${GLOBAL_MEMO_MS / 1000}` } }));
  }
  globalMemoOf.set(origin, { gen, at: now });
  return gen;
}

export function resetEdgeCacheMemo(): void {
  memoOf.clear();
  globalMemoOf.clear();
}

/**
 * Wraps `next` (the OpenNext handler). Requests that are not cacheable, or any cache failure, go
 * straight to `next`: the cache can only make things faster, never wrong.
 */
export function createEdgeCache(deps: EdgeCacheDeps) {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? ((m: string) => console.warn(m));

  return async function serve(request: Request, next: () => Promise<Response>): Promise<Response> {
    const cache = deps.cache;
    const kind = cache ? edgeRequestKind(request) : null;
    if (!cache || !kind) return next();
    const url = new URL(request.url);
    let key: Request;
    let ttl = EDGE_TTL_SECONDS;
    const store = (res: Response) => {
      if (!isEdgeCacheableResponse(res, url.pathname, kind)) return;
      const copy = res.clone();
      deps.background(
        cache.put(key, toStorable(copy, ttl, now())).catch((error) => log(`[edge-cache] store failed: ${error instanceof Error ? error.message : String(error)}`)),
      );
    };
    try {
      const gen = await readGeneration(cache, url.origin, now());
      const global = deps.globalGeneration ? await readGlobalGeneration(cache, url.origin, now(), deps.globalGeneration) : null;
      if (global) ttl = EDGE_MAX_TTL_SECONDS;
      const variant = kind === 'rsc' ? `&__rsc=${await rscVariant(request.headers)}` : '';
      const listing = (kind === 'rsc' ? RSC_QUERY : PAGE_QUERY).exec(url.search)?.[1];
      const pageKey = listing ? `&page=${listing}` : '';
      key = new Request(`${url.origin}${url.pathname}?__edge=${encodeURIComponent(global ? `${gen}.${global}` : gen)}${pageKey}${variant}`);
      const hit = await cache.match(key);
      if (hit) {
        const stale = global !== null && now() - Number(hit.headers.get(STORED_AT) ?? 0) > EDGE_FRESH_SECONDS * 1000;
        // Background refresh: this visitor gets the stored page at once, the next one a fresh copy.
        if (stale && request.method === 'GET') {
          deps.background(next().then(store, (error) => log(`[edge-cache] refresh failed: ${error instanceof Error ? error.message : String(error)}`)));
        }
        return fromCache(hit, url.pathname, request.method === 'HEAD', stale);
      }
    } catch (error) {
      log(`[edge-cache] lookup failed: ${error instanceof Error ? error.message : String(error)}`);
      return next();
    }

    const res = await next();
    if (request.method === 'GET') store(res);
    return res;
  };
}

/** The stored copy: no cookie, no Vary (the Cache API would otherwise vary on it), bounded TTL; originals kept in helper headers. */
function toStorable(res: Response, ttl: number, storedAt: number): Response {
  const headers = new Headers(res.headers);
  headers.delete('set-cookie');
  headers.set(ORIGINAL_CC, res.headers.get('cache-control') ?? '');
  headers.set(ORIGINAL_VARY, res.headers.get('vary') ?? '');
  headers.set(STORED_AT, String(storedAt));
  headers.set(STATUS, String(res.status));
  headers.delete('vary');
  headers.set('cache-control', `public, max-age=${ttl}`);
  return new Response(res.body, { status: 200, headers });
}

function fromCache(hit: Response, pathname: string, head: boolean, stale = false): Response {
  const headers = new Headers(hit.headers);
  const cc = headers.get(ORIGINAL_CC);
  const vary = headers.get(ORIGINAL_VARY);
  headers.delete(ORIGINAL_CC);
  headers.delete(ORIGINAL_VARY);
  headers.delete(STORED_AT);
  const status = Number(headers.get(STATUS)) || hit.status;
  headers.delete(STATUS);
  if (cc) headers.set('cache-control', cc);
  else headers.delete('cache-control');
  if (vary) headers.set('vary', vary);
  headers.set('x-edge-cache', stale ? 'STALE' : 'HIT');
  const locale = pathLocale(pathname);
  if (locale) headers.append('set-cookie', `${LOCALE_COOKIE}=${locale}; Path=/; SameSite=lax`);
  return new Response(head ? null : hit.body, { status, headers });
}

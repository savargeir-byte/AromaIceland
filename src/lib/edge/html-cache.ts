/**
 * Edge HTML cache for the custom domain (Workers Free: 10 ms CPU per request, and a burst of cold
 * isolates answers 503 / error 1102 even for cached pages). Served from the colo's Cache API
 * (`caches.default`), so a hit costs almost no CPU and does not start the Next.js server.
 *
 * Active only when the request's host is NOT a platform host (*.workers.dev has no Cache API) and
 * only for anonymous, query-less GET/HEAD requests of public locale pages. The bag, checkout and
 * search pages are static shells (cart, order config and search run in the browser; prices are
 * recomputed by the order API), so they are cached like any page: sending them through Next.js
 * on every visit caused error 1102 (P0 2026-12-10). Never cached: draft preview, a search with a
 * query string, /api/**, assets, error responses, responses that set cookies (except the next-intl
 * NEXT_LOCALE cookie, which is stripped before storing and rebuilt on a hit from the path's
 * locale: identical to what the origin sets), `private` / `no-store` responses.
 *
 * Purge: there is no purge-by-tag on Workers Free. Entries live at most EDGE_TTL_SECONDS and are
 * keyed by a per-host GENERATION. A CMS revalidation call bumps the generation in the colo that
 * receives it (bumpGeneration), which orphans every entry of that host there at once. Other colos
 * converge within EDGE_TTL_SECONDS. The noindex headers etc. are stored with the response, so
 * they are served unchanged.
 *
 * Pure of Cloudflare types (structural interfaces below) so the decision logic is unit-tested.
 */

export const EDGE_TTL_SECONDS = 300;
/** Must exceed EDGE_TTL_SECONDS: a generation pointer outlives every entry stored under the previous one. */
export const GENERATION_TTL_SECONDS = 600;
const GENERATION_MEMO_MS = 5_000;
const GENERATION_PATH = '/__edge-generation';
const ORIGINAL_CC = 'x-edge-origin-cache-control';
const ORIGINAL_VARY = 'x-edge-origin-vary';
const LOCALE_COOKIE = 'NEXT_LOCALE';
/** GA4 cookies (src/lib/consent.ts GA_COOKIE), set only after consent. */
const GA_COOKIE = /^(_ga(_[A-Z0-9]+)?|_gid|_gat.*)$/;

const PLATFORM_HOSTS = /(?:^|\.)(?:workers\.dev|pages\.dev)$/i;
const PUBLIC_PAGE = /^\/(?:is|en)(?:\/[^?#]*)?$/;
const BYPASS_REQUEST_HEADERS = ['authorization', 'range', 'rsc', 'next-router-state-tree', 'next-router-prefetch', 'next-router-segment-prefetch', 'x-prerender-revalidate', 'x-middleware-prefetch'];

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

/** Whether this request may be answered from / stored in the edge cache. */
export function isEdgeCacheableRequest(req: RequestFacts): boolean {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  let url: URL;
  try {
    url = new URL(req.url);
  } catch {
    return false;
  }
  if (!edgeCacheHost(url.hostname) || url.search !== '' || url.hash !== '') return false;
  if (!PUBLIC_PAGE.test(url.pathname) || url.pathname.includes('//')) return false;
  if (!isAnonymousCookieHeader(req.headers.get('cookie'))) return false;
  return !BYPASS_REQUEST_HEADERS.some((h) => req.headers.has(h));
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

/** Whether a response may be stored. Only the NEXT_LOCALE cookie (for the path's own locale) is tolerated. */
export function isEdgeCacheableResponse(res: Response, pathname: string): boolean {
  if (res.status !== 200 || !(res.headers.get('content-type') ?? '').toLowerCase().startsWith('text/html')) return false;
  if (/(?:^|[ ,])(?:private|no-store|no-cache)(?:[ ,=]|$)/i.test(res.headers.get('cache-control') ?? '')) return false;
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
}

const memoOf = new Map<string, { gen: string; at: number }>();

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
  return true;
}

export function resetEdgeCacheMemo(): void {
  memoOf.clear();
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
    if (!cache || !isEdgeCacheableRequest(request)) return next();
    const url = new URL(request.url);
    let key: Request;
    try {
      const gen = await readGeneration(cache, url.origin, now());
      key = new Request(`${url.origin}${url.pathname}?__edge=${gen}`);
      const hit = await cache.match(key);
      if (hit) return fromCache(hit, url.pathname, request.method === 'HEAD');
    } catch (error) {
      log(`[edge-cache] lookup failed: ${error instanceof Error ? error.message : String(error)}`);
      return next();
    }

    const res = await next();
    if (request.method === 'GET' && isEdgeCacheableResponse(res, url.pathname)) {
      const copy = res.clone();
      deps.background(
        cache.put(key, toStorable(copy)).catch((error) => log(`[edge-cache] store failed: ${error instanceof Error ? error.message : String(error)}`)),
      );
    }
    return res;
  };
}

/** The stored copy: no cookie, no Vary (the Cache API would otherwise vary on it), short TTL; originals kept in helper headers. */
function toStorable(res: Response): Response {
  const headers = new Headers(res.headers);
  headers.delete('set-cookie');
  headers.set(ORIGINAL_CC, res.headers.get('cache-control') ?? '');
  headers.set(ORIGINAL_VARY, res.headers.get('vary') ?? '');
  headers.delete('vary');
  headers.set('cache-control', `public, max-age=${EDGE_TTL_SECONDS}`);
  return new Response(res.body, { status: 200, headers });
}

function fromCache(hit: Response, pathname: string, head: boolean): Response {
  const headers = new Headers(hit.headers);
  const cc = headers.get(ORIGINAL_CC);
  const vary = headers.get(ORIGINAL_VARY);
  headers.delete(ORIGINAL_CC);
  headers.delete(ORIGINAL_VARY);
  if (cc) headers.set('cache-control', cc);
  else headers.delete('cache-control');
  if (vary) headers.set('vary', vary);
  headers.set('x-edge-cache', 'HIT');
  const locale = pathLocale(pathname);
  if (locale) headers.append('set-cookie', `${LOCALE_COOKIE}=${locale}; Path=/; SameSite=lax`);
  return new Response(head ? null : hit.body, { status: hit.status, headers });
}

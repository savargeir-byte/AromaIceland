import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bumpGeneration,
  createEdgeCache,
  edgeRequestKind,
  edgeCacheHost,
  isAnonymousCookieHeader,
  isEdgeCacheableRequest,
  isEdgeCacheableResponse,
  resetEdgeCacheMemo,
  type CacheLike,
} from '@/lib/edge/html-cache';
import { createEdgeHandler, globalEdgeGeneration, noindexFor, type EdgeEnv } from '@/lib/edge/entry';

const req = (url: string, init: RequestInit = {}) => new Request(url, init);
const HOST = 'https://www.example.test';
const html = (init: { status?: number; headers?: Record<string, string>; cookies?: string[] } = {}) => {
  const headers = new Headers({
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 's-maxage=408, stale-while-revalidate=2592000',
    vary: 'RSC, Next-Router-State-Tree',
    'x-robots-tag': 'noindex, nofollow, noarchive',
    ...init.headers,
  });
  for (const c of init.cookies ?? []) headers.append('set-cookie', c);
  return new Response('<html>page</html>', { status: init.status ?? 200, headers });
};

describe('edge cache: which requests', () => {
  it('only on real hostnames, never workers.dev / pages.dev / localhost / IPs', () => {
    expect(edgeCacheHost('www.aromaiceland.com')).toBe(true);
    for (const h of ['aromaiceland-web.sendowebmaster.workers.dev', 'x.pages.dev', 'localhost', 'a.localhost', '127.0.0.1', '[::1]', 'intranet']) expect(edgeCacheHost(h), h).toBe(false);
  });

  it('anonymous GET/HEAD of public locale pages without query', () => {
    for (const p of ['/is', '/en', '/is/vorur', '/en/products/some-product', '/is/flokkar/kerti']) {
      expect(isEdgeCacheableRequest(req(`${HOST}${p}`)), p).toBe(true);
    }
    expect(isEdgeCacheableRequest(req(`${HOST}/is`, { method: 'HEAD' }))).toBe(true);
  });

  it('refuses everything else', () => {
    const no = (url: string, init?: RequestInit) => expect(isEdgeCacheableRequest(req(url, init)), `${init?.method ?? 'GET'} ${url}`).toBe(false);
    no(`${HOST}/is`, { method: 'POST', body: 'x' });
    no(`${HOST}/is?utm=1`);
    for (const p of ['/api/revalidate', '/api/preview', '/_next/static/a.js', '/media/u/k', '/_img/a.webp', '/studio', '/is/leit?term=x', '/en/search?term=x', '/is//x', '/wp-login.php?x=1']) no(`${HOST}${p}`);
    no('https://aromaiceland-web.sendowebmaster.workers.dev/is');
    no(`${HOST}/is`, { headers: { cookie: '__prerender_bypass=abc' } });
    no(`${HOST}/is`, { headers: { cookie: 'NEXT_LOCALE=is; aroma_cms_preview=1.2' } });
    no(`${HOST}/is`, { headers: { authorization: 'Bearer x' } });
    no(`${HOST}/is`, { headers: { rsc: '1' } });
    no(`${HOST}/is`, { headers: { 'next-router-prefetch': '1' } });
    no(`${HOST}/is`, { headers: { range: 'bytes=0-9' } });
  });

  it('RSC payloads of client navigations: only with RSC: 1 and a lone _rsc parameter', () => {
    const rsc = { rsc: '1', 'next-router-state-tree': '%5B%22%22%5D' };
    expect(edgeRequestKind(req(`${HOST}/is/vorur?_rsc=ab12c`, { headers: rsc }))).toBe('rsc');
    expect(edgeRequestKind(req(`${HOST}/is/vorur`))).toBe('html');
    expect(edgeRequestKind(req(`${HOST}/is/vorur?_rsc=ab12c&x=1`, { headers: rsc }))).toBeNull();
    expect(edgeRequestKind(req(`${HOST}/is/vorur?_rsc=ab12c`))).toBeNull();
    expect(edgeRequestKind(req(`${HOST}/is/vorur?_rsc=ab12c`, { headers: { ...rsc, cookie: 'sid=1' } }))).toBeNull();
    expect(edgeRequestKind(req(`${HOST}/wp-login.php?_rsc=ab12c`, { headers: rsc }))).toBeNull();
  });

  it('catalog listing pages ?page=2..999 alone (or before _rsc), nothing else', () => {
    const rsc = { rsc: '1' };
    expect(edgeRequestKind(req(`${HOST}/is/vorur?page=2`))).toBe('html');
    expect(edgeRequestKind(req(`${HOST}/en/products?page=999`))).toBe('html');
    expect(edgeRequestKind(req(`${HOST}/en/products?page=2&_rsc=ab12c`, { headers: rsc }))).toBe('rsc');
    for (const q of ['?page=1', '?page=0', '?page=02', '?page=1000', '?page=2&sort=name', '?sort=name&page=2', '?page=2&_rsc=x']) {
      expect(edgeRequestKind(req(`${HOST}/en/products${q}`)), q).toBeNull();
    }
    expect(edgeRequestKind(req(`${HOST}/wp-login.php?page=2`))).toBeNull();
  });

  it('robots.txt and sitemap.xml as files; any other public path only for its 404', () => {
    expect(edgeRequestKind(req(`${HOST}/robots.txt`))).toBe('file');
    expect(edgeRequestKind(req(`${HOST}/sitemap.xml`))).toBe('file');
    for (const p of ['/', '/wp-login.php', '/security.txt', '/iss', '/about-us']) expect(edgeRequestKind(req(`${HOST}${p}`)), p).toBe('missing');
    const notFound = () => html({ status: 404, headers: { 'cache-control': 'private, no-cache, no-store, max-age=0, must-revalidate' } });
    expect(isEdgeCacheableResponse(notFound(), '/wp-login.php', 'missing')).toBe(true);
    expect(isEdgeCacheableResponse(notFound(), '/is/karfa', 'html')).toBe(true);
    expect(isEdgeCacheableResponse(html(), '/about-us', 'missing')).toBe(false); // only its 404
    expect(isEdgeCacheableResponse(html({ status: 307 }), '/', 'missing')).toBe(false);
    expect(isEdgeCacheableResponse(html({ status: 404, cookies: ['sid=1'] }), '/x', 'missing')).toBe(false);
    const robots = () => new Response('User-agent: *', { headers: { 'content-type': 'text/plain', 'cache-control': 'public, max-age=0, must-revalidate' } });
    expect(isEdgeCacheableResponse(robots(), '/robots.txt', 'file')).toBe(true);
    expect(isEdgeCacheableResponse(robots(), '/sitemap.xml', 'file')).toBe(false); // wrong type
    expect(isEdgeCacheableResponse(html(), '/robots.txt', 'file')).toBe(false);
  });

  it('tolerates only the next-intl locale cookie', () => {
    expect(isAnonymousCookieHeader(null)).toBe(true);
    expect(isAnonymousCookieHeader('')).toBe(true);
    expect(isAnonymousCookieHeader('NEXT_LOCALE=en')).toBe(true);
    expect(isAnonymousCookieHeader('NEXT_LOCALE=en; session=1')).toBe(false);
    expect(isAnonymousCookieHeader('__prerender_bypass=1')).toBe(false);
    expect(isEdgeCacheableRequest(req(`${HOST}/en`, { headers: { cookie: 'NEXT_LOCALE=en' } }))).toBe(true);
  });
});

describe('edge cache: which responses', () => {
  it('a 200 HTML page; the NEXT_LOCALE cookie of its own locale is tolerated', () => {
    expect(isEdgeCacheableResponse(html(), '/is/vorur')).toBe(true);
    expect(isEdgeCacheableResponse(html({ cookies: ['NEXT_LOCALE=is; Path=/; SameSite=lax'] }), '/is/vorur')).toBe(true);
  });

  it('never errors, redirects, non-HTML, private/no-store or any other cookie', () => {
    for (const status of [201, 301, 307, 308, 410, 500, 503]) expect(isEdgeCacheableResponse(html({ status }), '/is'), String(status)).toBe(false);
    expect(isEdgeCacheableResponse(new Response('{}', { headers: { 'content-type': 'application/json' } }), '/is')).toBe(false);
    expect(isEdgeCacheableResponse(html({ headers: { 'cache-control': 'private, no-store' } }), '/is')).toBe(false);
    expect(isEdgeCacheableResponse(html({ headers: { 'cache-control': 'no-cache' } }), '/is')).toBe(false);
    expect(isEdgeCacheableResponse(html({ headers: { 'cache-control': 'private, max-age=0' } }), '/is')).toBe(false);
    expect(isEdgeCacheableResponse(html({ cookies: ['session=abc; HttpOnly'] }), '/is')).toBe(false);
    expect(isEdgeCacheableResponse(html({ cookies: ['NEXT_LOCALE=en; Path=/'] }), '/is')).toBe(false); // wrong locale for the path
    expect(isEdgeCacheableResponse(html({ cookies: ['NEXT_LOCALE=is; Path=/', 'other=1'] }), '/is')).toBe(false);
  });
});

/** Minimal Cache API: keyed by URL, honours max-age, rejects like the real one on Vary: *. */
function fakeCache(clock: { now: number }) {
  const store = new Map<string, { res: Response; until: number }>();
  const cache: CacheLike & { store: typeof store } = {
    store,
    async match(r) {
      const e = store.get(r.url);
      if (!e || e.until <= clock.now) return undefined;
      return e.res.clone();
    },
    async put(r, res) {
      const m = /max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '');
      store.set(r.url, { res, until: clock.now + Number(m?.[1] ?? 0) * 1000 });
    },
  };
  return cache;
}

describe('edge cache: serve', () => {
  const clock = { now: 1_700_000_000_000 };
  let cache: ReturnType<typeof fakeCache>;
  let pending: Promise<unknown>[];
  let origin: ReturnType<typeof vi.fn<() => Promise<Response>>>;
  const serve = (r: Request) => createEdgeCache({ cache, background: (w) => pending.push(w), now: () => clock.now, log: () => undefined })(r, () => origin());
  const flush = () => Promise.all(pending.splice(0));

  beforeEach(() => {
    resetEdgeCacheMemo();
    clock.now = 1_700_000_000_000;
    cache = fakeCache(clock);
    pending = [];
    origin = vi.fn(async () => html({ cookies: ['NEXT_LOCALE=is; Path=/; SameSite=lax'] }));
  });

  it('miss -> origin, store; hit -> no origin call, headers restored, locale cookie rebuilt, noindex kept', async () => {
    const first = await serve(req(`${HOST}/is/vorur`));
    expect(first.headers.get('set-cookie')).toContain('NEXT_LOCALE=is');
    await flush();
    expect(origin).toHaveBeenCalledTimes(1);
    const stored = [...cache.store.values()][0]!.res;
    expect(stored.headers.get('set-cookie')).toBeNull();
    expect(stored.headers.get('vary')).toBeNull();
    expect(stored.headers.get('cache-control')).toBe('public, max-age=300');

    const second = await serve(req(`${HOST}/is/vorur`));
    expect(origin).toHaveBeenCalledTimes(1);
    expect(second.status).toBe(200);
    expect(await second.text()).toBe('<html>page</html>');
    expect(second.headers.get('x-edge-cache')).toBe('HIT');
    expect(second.headers.get('cache-control')).toBe('s-maxage=408, stale-while-revalidate=2592000');
    expect(second.headers.get('vary')).toBe('RSC, Next-Router-State-Tree');
    expect(second.headers.get('x-robots-tag')).toBe('noindex, nofollow, noarchive');
    expect(second.headers.get('set-cookie')).toBe('NEXT_LOCALE=is; Path=/; SameSite=lax');
    expect(second.headers.get('x-edge-origin-cache-control')).toBeNull();
  });

  it('HEAD is answered from the cache without a body; HEAD misses are not stored', async () => {
    origin.mockImplementation(async () => html({ cookies: ['NEXT_LOCALE=en; Path=/; SameSite=lax'] }));
    await serve(req(`${HOST}/en`, { method: 'HEAD' }));
    await flush();
    expect(cache.store.size).toBe(0);
    await serve(req(`${HOST}/en`));
    await flush();
    const head = await serve(req(`${HOST}/en`, { method: 'HEAD' }));
    expect(origin).toHaveBeenCalledTimes(2); // HEAD miss + GET miss, then the HEAD hit
    expect(head.headers.get('x-edge-cache')).toBe('HIT');
    expect(await head.text()).toBe('');
  });

  it('entries expire after the short TTL (300 s)', async () => {
    await serve(req(`${HOST}/is`));
    await flush();
    clock.now += 299_000;
    await serve(req(`${HOST}/is`));
    expect(origin).toHaveBeenCalledTimes(1);
    clock.now += 2_000;
    await serve(req(`${HOST}/is`));
    expect(origin).toHaveBeenCalledTimes(2);
  });

  it('never stores draft/personal requests, errors or cookie-setting responses', async () => {
    await serve(req(`${HOST}/is`, { headers: { cookie: '__prerender_bypass=x' } }));
    await serve(req(`${HOST}/is?x=1`));
    await serve(req(`${HOST}/api/revalidate`));
    origin.mockResolvedValueOnce(html({ cookies: ['sid=1'] }));
    await serve(req(`${HOST}/is/cart`));
    origin.mockResolvedValueOnce(html({ status: 503 }));
    await serve(req(`${HOST}/is/boom`));
    await flush();
    expect(cache.store.size).toBe(0);
  });

  it('a 404 is stored and served again as 404', async () => {
    origin.mockImplementation(async () => html({ status: 404, headers: { 'cache-control': 'private, no-store' } }));
    await serve(req(`${HOST}/wp-login.php`));
    await flush();
    const hit = await serve(req(`${HOST}/wp-login.php`));
    expect(origin).toHaveBeenCalledTimes(1);
    expect(hit.status).toBe(404);
    expect(hit.headers.get('x-edge-cache')).toBe('HIT');
    expect(hit.headers.get('x-edge-status')).toBeNull();
    expect(hit.headers.get('set-cookie')).toBeNull();
  });

  it('a revalidation bump orphans every stored page of the host (and only that host)', async () => {
    await serve(req(`${HOST}/is`));
    await serve(req(`${HOST}/en`));
    await flush();
    expect(origin).toHaveBeenCalledTimes(2);
    clock.now += 10_000; // beyond the 5 s generation memo
    expect(await bumpGeneration(cache, `${HOST}/api/revalidate`, clock.now)).toBe(true);
    await serve(req(`${HOST}/is`));
    expect(origin).toHaveBeenCalledTimes(3);
    await flush();
    await serve(req(`${HOST}/is`));
    expect(origin).toHaveBeenCalledTimes(3); // stored again under the new generation
    expect(await bumpGeneration(cache, 'https://aromaiceland-web.sendowebmaster.workers.dev/api/revalidate')).toBe(false);
    expect(await bumpGeneration(undefined, `${HOST}/api/revalidate`)).toBe(false);
  });

  it('with a global generation: long-lived, stale after 10 min (served at once, refreshed in the background), purged by a version or tag change', async () => {
    let global: string | null = 'v1.100';
    const serveG = (r: Request) =>
      createEdgeCache({ cache, background: (w) => pending.push(w), now: () => clock.now, log: () => undefined, globalGeneration: async () => global })(r, () => origin());
    await serveG(req(`${HOST}/is/vorur/x`));
    await flush();
    expect([...cache.store].find(([k]) => k.includes('/is/vorur/x'))![1].res.headers.get('cache-control')).toBe('public, max-age=86400');

    clock.now += 599_000;
    expect((await serveG(req(`${HOST}/is/vorur/x`))).headers.get('x-edge-cache')).toBe('HIT');
    clock.now += 2_000;
    const stale = await serveG(req(`${HOST}/is/vorur/x`));
    expect(stale.headers.get('x-edge-cache')).toBe('STALE');
    expect(stale.headers.get('x-edge-stored-at')).toBeNull();
    await flush();
    expect(origin).toHaveBeenCalledTimes(2); // the background refresh
    expect((await serveG(req(`${HOST}/is/vorur/x`))).headers.get('x-edge-cache')).toBe('HIT');

    clock.now += 20_000; // beyond the global memo
    global = 'v1.200'; // a CMS change (newest revalidateTag) in any colo
    expect((await serveG(req(`${HOST}/is/vorur/x`))).headers.get('x-edge-cache')).toBeNull();
    expect(origin).toHaveBeenCalledTimes(3);
    await flush();
    clock.now += 20_000;
    global = 'v2.200'; // a deploy
    await serveG(req(`${HOST}/is/vorur/x`));
    expect(origin).toHaveBeenCalledTimes(4);
  });

  it('RSC payloads are stored per router-header variant; an HTML answer to an RSC request is not stored', async () => {
    const flight = () => new Response('0:["x"]', { headers: { 'content-type': 'text/x-component', vary: 'RSC, Next-Router-State-Tree' } });
    origin.mockImplementation(async () => flight());
    const nav = (tree: string) => req(`${HOST}/en/products?_rsc=abc`, { headers: { rsc: '1', 'next-router-state-tree': tree } });
    await serve(nav('A'));
    await flush();
    expect((await serve(nav('A'))).headers.get('x-edge-cache')).toBe('HIT');
    expect(origin).toHaveBeenCalledTimes(1);
    await serve(nav('B')); // same _rsc, other router state: never the stored payload
    expect(origin).toHaveBeenCalledTimes(2);
    origin.mockImplementation(async () => html());
    await serve(req(`${HOST}/en/faq?_rsc=abc`, { headers: { rsc: '1' } }));
    await flush();
    expect([...cache.store.keys()].some((k) => k.includes('/en/faq'))).toBe(false);
  });

  it('each listing page number is its own entry', async () => {
    let n = 0;
    origin.mockImplementation(async () => new Response(`<html>${++n}</html>`, { headers: { 'content-type': 'text/html' } }));
    await serve(req(`${HOST}/en/products?page=2`));
    await serve(req(`${HOST}/en/products?page=3`));
    await flush();
    const hit = await serve(req(`${HOST}/en/products?page=2`));
    expect(hit.headers.get('x-edge-cache')).toBe('HIT');
    expect(await hit.text()).toBe('<html>1</html>');
    expect(origin).toHaveBeenCalledTimes(2);
  });

  it('a failing or missing Cache API only costs the speed-up', async () => {
    const broken: CacheLike = { match: async () => Promise.reject(new Error('cache down')), put: async () => Promise.reject(new Error('cache down')) };
    const res = await createEdgeCache({ cache: broken, background: () => undefined, log: () => undefined })(req(`${HOST}/is`), async () => html());
    expect(res.status).toBe(200);
    const none = await createEdgeCache({ cache: undefined, background: () => undefined })(req(`${HOST}/is`), async () => html());
    expect(none.status).toBe(200);
  });
});

describe('Worker entry (redirects + cache in front of OpenNext)', () => {
  const env: EdgeEnv = {
    CONTENT_SOURCE: 'd1',
    NEXT_PUBLIC_SITE_ENV: 'preview',
    NEXT_PUBLIC_SITE_URL: 'https://aromaiceland-web.sendowebmaster.workers.dev',
    DEPLOY_ENV: 'preview',
    NEXT_INC_CACHE_KV: { get: async () => null, put: async () => undefined },
    DB: { prepare: () => ({ all: async () => ({ results: [{ from_path: '/cms-old', to_path: '/is/cms-new', permanent: 1 }] }) }) as never },
  };
  const ctx = { waitUntil: () => undefined };

  it('a D1 redirect answers before OpenNext, 308, noindex on a non-production site, query kept', async () => {
    const handle = createEdgeHandler({ fallbackRedirects: [] });
    const next = vi.fn(async () => html());
    const res = await handle(req('https://aromaiceland-web.sendowebmaster.workers.dev/cms-old?a=1'), env, ctx, next);
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe('/is/cms-new?a=1');
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
    expect(next).not.toHaveBeenCalled();
    const pass = await handle(req('https://aromaiceland-web.sendowebmaster.workers.dev/is/vorur'), env, ctx, next);
    expect(pass.status).toBe(200);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('is inactive for other content sources (their redirects stay in next.config.ts) and for non-GET', async () => {
    const handle = createEdgeHandler({ fallbackRedirects: [] });
    const next = vi.fn(async () => html());
    await handle(req('https://x.workers.dev/cms-old'), { ...env, CONTENT_SOURCE: 'local' }, ctx, next);
    await handle(req('https://x.workers.dev/cms-old', { method: 'POST', body: 'x' }), env, ctx, next);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('global generation = deploy version + newest revalidateTag; null without bindings or when D1 fails', async () => {
    const db = (m: number | null) => ({ prepare: () => ({ all: async () => ({ results: [{ m }] }) }) }) as never;
    expect(await globalEdgeGeneration({ CF_VERSION_METADATA: { id: 'abc' }, NEXT_TAG_CACHE_D1: db(42) })).toBe('abc.42');
    expect(await globalEdgeGeneration({ CF_VERSION_METADATA: { id: 'abc' }, NEXT_TAG_CACHE_D1: db(null) })).toBe('abc.0');
    expect(await globalEdgeGeneration({ NEXT_TAG_CACHE_D1: db(42) })).toBeNull();
    const broken = { prepare: () => ({ all: async () => Promise.reject(new Error('d1 down')) }) } as never;
    vi.spyOn(console, 'warn').mockImplementationOnce(() => undefined);
    expect(await globalEdgeGeneration({ CF_VERSION_METADATA: { id: 'abc' }, NEXT_TAG_CACHE_D1: broken })).toBeNull();
  });

  it('noindex follows the site rule: indexable only when approved and on the canonical host', () => {
    expect(noindexFor(env, 'aromaiceland-web.sendowebmaster.workers.dev')).toBe(true);
    const live: EdgeEnv = { ...env, NEXT_PUBLIC_SITE_ENV: 'production', DEPLOY_ENV: 'production', NEXT_PUBLIC_SITE_URL: 'https://www.example.test', SITE_INDEXING_APPROVED: 'true' };
    expect(noindexFor(live, 'www.example.test')).toBe(false);
    expect(noindexFor(live, 'other.example.test')).toBe(true);
    expect(noindexFor({ ...live, SITE_INDEXING_APPROVED: undefined }, 'www.example.test')).toBe(true);
  });
});

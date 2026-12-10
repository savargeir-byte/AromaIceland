import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  buildRedirectMap,
  createRedirectStore,
  lookupRedirect,
  mapFromFallback,
  normalizeRedirectPath,
  redirectLocation,
  REDIRECT_KV_KEY,
  skipsRedirects,
  type FallbackRedirect,
} from '@/lib/edge/redirects';

const fallback = JSON.parse(readFileSync('content-import/redirects.json', 'utf8')) as FallbackRedirect[];

describe('redirect map', () => {
  it('matches without trailing slash, ignores inactive, unsafe and looping rows, keeps the first duplicate', () => {
    const map = buildRedirectMap([
      { from_path: '/old/', to_path: '/is/new', permanent: 1 },
      { from_path: '/off', to_path: '/is/x', permanent: 1, active: 0 },
      { from_path: '/evil', to_path: '//evil.example', permanent: 1 },
      { from_path: '/evil2', to_path: 'javascript:alert(1)', permanent: 1 },
      { from_path: '/loop', to_path: '/loop/', permanent: 1 },
      { from_path: '/old', to_path: '/is/other', permanent: 1 },
      { from_path: '/temp', to_path: 'https://example.org/a', permanent: 0 },
    ]);
    expect(lookupRedirect(map, '/old')).toEqual({ to: '/is/new', permanent: true });
    expect(lookupRedirect(map, '/old/')).toEqual({ to: '/is/new', permanent: true });
    expect(lookupRedirect(map, '/temp')).toEqual({ to: 'https://example.org/a', permanent: false });
    for (const p of ['/off', '/evil', '/evil2', '/loop', '/', '/is']) expect(lookupRedirect(map, p), p).toBeUndefined();
    expect(map.size).toBe(2);
  });

  it('decodes percent escapes and keeps the query string unless the target has its own', () => {
    expect(normalizeRedirectPath('/product-page/caf%C3%A9/')).toBe('/product-page/café');
    expect(normalizeRedirectPath('/%E0%A4%A')).toBe('/%E0%A4%A');
    const u = new URL('https://x.example/old?utm=1');
    expect(redirectLocation({ to: '/is/new', permanent: true }, u)).toBe('/is/new?utm=1');
    expect(redirectLocation({ to: '/is/new?a=b', permanent: true }, u)).toBe('/is/new?a=b');
    expect(redirectLocation({ to: 'https://example.org/p', permanent: true }, u)).toBe('https://example.org/p');
  });

  it('never looks at assets, the API or Next internals', () => {
    for (const p of ['/api/revalidate', '/_next/static/a.js', '/_img/x.webp', '/media/u/k', '/og/a.png', '/studio/x']) expect(skipsRedirects(p), p).toBe(true);
    for (const p of ['/about-us', '/is/about-us', '/media-kit']) expect(skipsRedirects(p), p).toBe(false);
  });

  it('the bundled build-time list loads completely (94 redirects, all permanent)', () => {
    const map = mapFromFallback(fallback);
    expect(map.size).toBe(fallback.length);
    expect(lookupRedirect(map, '/about-us')).toEqual({ to: '/en/about', permanent: true });
  });
});

const rows = (...r: [string, string][]) => ({ results: r.map(([from_path, to_path]) => ({ from_path, to_path, permanent: 1 })) });

describe('redirect store (KV + D1 + fallback)', () => {
  function setup(opts: { kv?: string | null; d1?: 'ok' | 'fail' | 'none'; kvFails?: boolean } = {}) {
    const kv = new Map<string, string>();
    if (opts.kv) kv.set(REDIRECT_KV_KEY, opts.kv);
    const all = vi.fn(async () => {
      if (opts.d1 === 'fail') throw new Error('D1 down');
      return rows(['/cms-old', '/is/cms-new']);
    });
    let t = 1_000_000;
    const store = createRedirectStore({
      kv: {
        get: async (k) => {
          if (opts.kvFails) throw new Error('KV down');
          return kv.get(k) ?? null;
        },
        put: async (k, v) => void kv.set(k, v),
      },
      db: opts.d1 === 'none' ? null : { prepare: () => ({ all }) as never },
      fallback,
      now: () => t,
      log: () => undefined,
    });
    return { store, kv, all, advance: (ms: number) => (t += ms) };
  }

  it('first use reads D1 once, stores the rows in KV and then serves from isolate memory', async () => {
    const { store, kv, all, advance } = setup();
    expect(lookupRedirect(await store.get(), '/cms-old')?.to).toBe('/is/cms-new');
    expect(lookupRedirect(await store.get(), '/cms-old')?.to).toBe('/is/cms-new');
    expect(all).toHaveBeenCalledTimes(1);
    expect(JSON.parse(kv.get(REDIRECT_KV_KEY)!)).toEqual([{ from_path: '/cms-old', to_path: '/is/cms-new', permanent: 1 }]);
    // After the memo expires another isolate/refresh reads KV, not D1.
    advance(31_000);
    expect(lookupRedirect(await store.get(), '/cms-old')?.to).toBe('/is/cms-new');
    expect(all).toHaveBeenCalledTimes(1);
  });

  it('a CMS edit (KV key dropped by the revalidate call) is re-read from D1; the build-time list no longer applies', async () => {
    const { store, kv, all, advance } = setup({ kv: JSON.stringify([{ from_path: '/stale', to_path: '/is/x', permanent: 1 }]) });
    const first = await store.get();
    expect(lookupRedirect(first, '/stale')).toBeDefined();
    expect(lookupRedirect(first, '/about-us')).toBeUndefined(); // D1/KV is authoritative: a deleted row stays deleted
    kv.delete(REDIRECT_KV_KEY);
    advance(31_000);
    const next = await store.get();
    expect(lookupRedirect(next, '/stale')).toBeUndefined();
    expect(lookupRedirect(next, '/cms-old')).toBeDefined();
    expect(all).toHaveBeenCalledTimes(1);
  });

  it('falls back to the build-time list when D1 and KV fail, and retries soon', async () => {
    const { store, all, advance } = setup({ d1: 'fail', kvFails: true });
    expect(lookupRedirect(await store.get(), '/about-us')).toEqual({ to: '/en/about', permanent: true });
    advance(6_000);
    await store.get();
    expect(all).toHaveBeenCalledTimes(2);
  });

  it('uses the build-time list without any binding', async () => {
    const { store } = setup({ d1: 'none' });
    expect(lookupRedirect(await store.get(), '/is/about-us')).toBeDefined();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { KvLike } from '@/lib/d1/database';
import { createPreviewSession, PREVIEW_SESSION_COOKIE } from '@/lib/cms-signature';
import { APPROVAL_SECRET, catalogFixture } from './helpers/d1-fixture';
import type { SqliteD1 } from './helpers/d1-sqlite';

/** Worker wiring of the D1 provider: caching, outage snapshot, signed preview. Bindings are mocked. */

const PREVIEW_SECRET = 'preview-test-secret-0123456789abcdefghij';
let db: SqliteD1;
const kv = new Map<string, string>();
const memoryKv: KvLike = {
  get: async (key) => kv.get(key) ?? null,
  put: async (key, value) => void kv.set(key, value),
};
let draft = false;
let sessionCookie: string | undefined;
let cachedCalls = 0;
const lifetimes = new Map<string, number | undefined>();
const epochs = new Map<string, string | undefined>();
const tagsOf = new Map<string, string[] | undefined>();

vi.mock('@/lib/d1/binding', () => ({
  contentDatabase: async () => db,
  snapshotStore: async () => memoryKv,
  runInBackground: async (work: Promise<unknown>) => void (await work),
}));
vi.mock('next/cache', () => ({
  // Pass-through: the Next data cache is not under test; count how often it would be consulted.
  unstable_cache: (fn: () => Promise<unknown>, keys: string[], opts: { revalidate?: number; tags?: string[] }) => () => {
    cachedCalls++;
    tagsOf.set(keys.slice(1, 3).join(':'), opts.tags);
    lifetimes.set(keys.slice(1, 3).join(':'), opts.revalidate);
    epochs.set(keys.slice(1, 3).join(':'), keys[3]);
    return fn();
  },
}));
vi.mock('next/headers', () => ({
  draftMode: async () => ({ isEnabled: draft }),
  cookies: async () => ({ get: (name: string) => (name === PREVIEW_SESSION_COOKIE && sessionCookie ? { value: sessionCookie } : undefined) }),
}));

beforeEach(() => {
  db = catalogFixture();
  kv.clear();
  draft = false;
  sessionCookie = undefined;
  cachedCalls = 0;
  lifetimes.clear();
  vi.stubEnv('APPROVAL_SIGNING_SECRET', APPROVAL_SECRET);
  vi.stubEnv('PREVIEW_SECRET', PREVIEW_SECRET);
});
afterEach(() => vi.unstubAllEnvs());

const provider = async () => (await import('@/lib/content/d1-provider')).d1Provider;

describe('d1Provider', () => {
  it('is the d1 provider and serves the public catalog through the cache', async () => {
    const p = await provider();
    expect(p.name).toBe('d1');
    expect((await p.getProducts('is')).map((x) => x.slug)).toEqual(['cms', 'repo', 'sanity']);
    expect((await p.getProduct('is', 'repo'))?.slug).toBe('repo');
    expect(await p.getProduct('is', 'restricted')).toBeNull();
    expect(await p.getProduct('is', 'pending')).toBeNull();
    expect((await p.getCategory('is', 'cat-a'))?.slug).toBe('cat-a');
    expect(await p.getCategory('is', 'cat-hidden')).toBeNull();
    expect(cachedCalls).toBeGreaterThan(0);
  });

  it('tags one product page by that product only; menus depend on product links, not content', async () => {
    const p = await provider();
    // 'en': the snapshot keeper's per-isolate memory outlives kv.clear() between tests.
    expect((await p.getProductIndex!('en')).map((x) => x.slug)).toEqual((await p.getProducts('en')).map((x) => x.slug));
    await p.getProduct('is', 'repo');
    await p.getNavigation('is').catch(() => null); // no menu in the fixture; the tags are what matters
    expect(tagsOf.get('product:repo:is')).toEqual(['d1', 'product:repo', 'productPage', 'category', 'media']);
    expect(tagsOf.get('product-index:en')).toEqual(['d1', 'productLinks', 'category']);
    expect(tagsOf.get('navigation:is')).not.toContain('product');
    // A D1 outage on a product read answers from the catalog snapshot (no per-product KV writes).
    expect([...kv.keys()].some((k) => k.includes('product:'))).toBe(false);
    db.failing = true;
    expect((await p.getProduct('en', 'repo'))?.slug).toBe('repo');
    db.failing = false;
  });

  it('answers from the last valid snapshot when D1 is unavailable, and fails when there is none', async () => {
    const p = await provider();
    // Nothing remembered yet: the outage surfaces (Next keeps the last rendered page).
    db.failing = true;
    await expect(p.getCategories('en')).rejects.toThrow(/simulated outage/);
    db.failing = false;

    const live = await p.getCategories('en');
    expect([...kv.keys()].some((k) => k.endsWith('categories:en'))).toBe(true);
    db.failing = true;
    expect(await p.getCategories('en')).toEqual(live);
    expect((await p.getProduct('is', 'repo').catch(() => 'no-snapshot-for-is')) === 'no-snapshot-for-is').toBe(true);
  });

  it('never snapshots draft previews and never serves them from the cache', async () => {
    draft = true;
    sessionCookie = createPreviewSession(PREVIEW_SECRET, Math.floor(Date.now() / 1000) + 600);
    const p = await provider();
    const slugs = (await p.getProducts('is')).map((x) => x.slug);
    expect(slugs).toContain('pending');
    expect(slugs).not.toContain('restricted');
    expect(kv.size).toBe(0);
    expect(cachedCalls).toBe(0);
  });

  it('draft mode alone (without a valid signed session) is not a preview', async () => {
    draft = true;
    const p = await provider();
    expect((await p.getProducts('is')).map((x) => x.slug)).not.toContain('pending');
    sessionCookie = createPreviewSession('another-secret-0123456789abcdefghijkl', Math.floor(Date.now() / 1000) + 600);
    expect((await p.getProducts('is')).map((x) => x.slug)).not.toContain('pending');
    sessionCookie = createPreviewSession(PREVIEW_SECRET, Math.floor(Date.now() / 1000) - 1);
    expect((await p.getProducts('is')).map((x) => x.slug)).not.toContain('pending');
  });

  it('without the signing secret only the unsigned repository scheme is public (non-production warns but still verifies nothing signed)', async () => {
    vi.stubEnv('APPROVAL_SIGNING_SECRET', '');
    vi.stubEnv('NEXT_PUBLIC_SITE_ENV', 'production');
    vi.resetModules();
    const p = await provider();
    expect((await p.getProducts('is')).map((x) => x.slug)).toEqual(['repo']);
  });

  it('the safety net bounds plain reads; clock-dependent reads expire at the next scheduled boundary', async () => {
    vi.stubEnv('CONTENT_SAFETY_NET_SECONDS', '21600');
    const at = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();
    db.raw.prepare(`INSERT INTO announcements (id, source, title_is, status, starts_at, ends_at) VALUES ('a', 'cms', 'Útsala', 'published', ?, ?), ('b', 'cms', 'Drög', 'draft', ?, NULL)`).run(at(-60), at(3000), at(120));
    const p = await provider();
    await p.getCategories('is');
    await p.getProducts('is');
    await p.getAnnouncements('is');
    expect(lifetimes.get('categories:is')).toBe(21600);
    expect(lifetimes.get('products:is')).toBe(lifetimes.get('announcements:is')); // sale prices depend on the clock too
    const ends = lifetimes.get('announcements:is')!;
    expect(ends).toBeGreaterThan(2900); // the published sale's end, not the draft's start
    expect(ends).toBeLessThanOrEqual(3000);
    db.raw.prepare(`INSERT INTO pages (id, source, key, title_is, title_en, status, scheduled_at) VALUES ('page-about', 'cms', 'about', 'Um okkur', 'About', 'scheduled', ?)`).run(at(10));
    vi.resetModules();
    await (await provider()).getPage('is', 'about');
    expect(lifetimes.get('page-about:is')).toBe(60); // at least a minute
    // A passed boundary changes the key, so an entry stored just before it is never read as fresh.
    const before = epochs.get('products:is');
    expect(epochs.get('categories:is')).toBeUndefined();
    db.raw.prepare(`UPDATE pages SET scheduled_at = ? WHERE id = 'page-about'`).run(at(-1));
    vi.resetModules();
    await (await provider()).getProducts('is');
    expect(epochs.get('products:is')).not.toBe(before);
  });
});

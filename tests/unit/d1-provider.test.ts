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

vi.mock('@/lib/d1/binding', () => ({
  contentDatabase: async () => db,
  snapshotStore: async () => memoryKv,
  runInBackground: async (work: Promise<unknown>) => void (await work),
}));
vi.mock('next/cache', () => ({
  // Pass-through: the Next data cache is not under test; count how often it would be consulted.
  unstable_cache: (fn: () => Promise<unknown>) => () => {
    cachedCalls++;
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
});

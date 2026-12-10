import { describe, expect, it } from 'vitest';
import type { KvLike } from '@/lib/d1/database';
import { createSnapshotKeeper, SNAPSHOT_PREFIX, snapshotIntervalSeconds, withSnapshot } from '@/lib/d1/snapshot';

/** Last-valid content snapshot for D1 outages (M04.2), against an in-memory KV. */
class MemoryKv implements KvLike {
  readonly data = new Map<string, string>();
  reads = 0;
  writes = 0;
  failing = false;
  async get(key: string) {
    this.reads++;
    if (this.failing) throw new Error('KV unavailable');
    return this.data.get(key) ?? null;
  }
  async put(key: string, value: string) {
    this.writes++;
    if (this.failing) throw new Error('KV unavailable');
    this.data.set(key, value);
  }
}

function setup(intervalSeconds = 3600) {
  const kv = new MemoryKv();
  let t = 1_000_000;
  const keeper = createSnapshotKeeper({ store: async () => kv, intervalSeconds, now: () => t, log: () => {} });
  return { kv, keeper, advance: (s: number) => (t += s * 1000) };
}

describe('content snapshot', () => {
  it('serves the last valid result when D1 fails, and re-throws when there is none', async () => {
    const { keeper } = setup();
    expect(await withSnapshot(keeper, 'products:is', async () => [{ slug: 'neutral' }])).toEqual([{ slug: 'neutral' }]);
    expect(await withSnapshot(keeper, 'products:is', async () => Promise.reject(new Error('D1_ERROR')))).toEqual([{ slug: 'neutral' }]);
    await expect(withSnapshot(keeper, 'faqs:is', async () => Promise.reject(new Error('D1_ERROR')))).rejects.toThrow('D1_ERROR');
  });

  it('writes only when content changed AND the interval has passed (KV write budget)', async () => {
    const { kv, keeper, advance } = setup(3600);
    await keeper.remember('home:is', { v: 1 });
    expect(kv.writes).toBe(1);
    await keeper.remember('home:is', { v: 1 });
    advance(7200);
    await keeper.remember('home:is', { v: 1 }); // unchanged: never rewritten
    expect(kv.writes).toBe(1);
    await keeper.remember('home:is', { v: 2 }); // changed, interval passed
    expect(kv.writes).toBe(2);
    advance(60);
    await keeper.remember('home:is', { v: 3 }); // changed, but within the interval
    expect(kv.writes).toBe(2);
    expect(JSON.parse(kv.data.get(`${SNAPSHOT_PREFIX}home:is`)!).data).toEqual({ v: 2 });
  });

  it('a new isolate reads the stored hash once instead of rewriting identical content', async () => {
    const { kv, keeper } = setup();
    await keeper.remember('nav:en', { main: [] });
    const fresh = createSnapshotKeeper({ store: async () => kv, intervalSeconds: 3600, now: () => 99_999_999, log: () => {} });
    await fresh.remember('nav:en', { main: [] });
    await fresh.remember('nav:en', { main: [] });
    expect(kv.writes).toBe(1);
  });

  it('never throws on KV errors and passes D1 errors through when KV is down too', async () => {
    const { kv, keeper } = setup();
    kv.failing = true;
    await expect(keeper.remember('k', { a: 1 })).resolves.toBeUndefined();
    await expect(withSnapshot(keeper, 'k', async () => Promise.reject(new Error('D1_ERROR')))).rejects.toThrow('D1_ERROR');
  });

  it('interval: default 6 h, bounded 15 min – 7 days', () => {
    expect(snapshotIntervalSeconds(undefined)).toBe(21_600);
    expect(snapshotIntervalSeconds('60')).toBe(21_600);
    expect(snapshotIntervalSeconds('3600')).toBe(3600);
  });
});

import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SqliteD1 } from './helpers/d1-sqlite';

const logged: unknown[][] = [];
vi.mock('@opennextjs/aws/adapters/logger.js', () => ({ error: (...args: unknown[]) => void logged.push(args) }));
const env: Record<string, unknown> = {};
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext: () => ({ env }) }));

import cache, { MAX_VALUE_BYTES, cacheKey } from '../../cloudflare/d1-incremental-cache';
// @ts-expect-error: plain ESM script without types
import * as populateScript from '../../scripts/cf-populate-d1-cache.mjs';

const migration = readFileSync(path.join(__dirname, '../../cloudflare/migrations/0001_incremental_cache.sql'), 'utf8');
const page = (html: string) => ({ type: 'app', html, rscData: undefined, meta: { status: 200 } }) as never;

let db: SqliteD1;
beforeEach(() => {
  logged.length = 0;
  db = new SqliteD1();
  db.exec(migration);
  db.exec(migration); // idempotent
  env.NEXT_INC_CACHE_D1 = db;
  process.env.OPEN_NEXT_BUILD_ID = 'build-A';
});
afterEach(() => {
  delete process.env.OPEN_NEXT_BUILD_ID;
  delete env.NEXT_INC_CACHE_D1;
});
const rows = () => db.raw.prepare('SELECT key, build_id, last_modified FROM incremental_cache ORDER BY key').all() as { key: string; build_id: string; last_modified: number }[];

describe('d1 incremental cache override', () => {
  it('stores and returns value + lastModified, per cache type', async () => {
    const before = Date.now();
    await cache.set('/p/a', page('<p>a</p>'), 'cache');
    await cache.set('/p/a', { kind: 'FETCH', data: {} } as never, 'fetch');
    const hit = await cache.get('/p/a', 'cache');
    expect(hit?.value).toEqual(page('<p>a</p>'));
    expect(hit?.lastModified).toBeGreaterThanOrEqual(before);
    expect((await cache.get('/p/a', 'fetch'))?.value).toEqual({ kind: 'FETCH', data: {} });
    expect(await cache.get('/p/a', 'composable')).toBeNull();
    expect(await cache.get('/missing')).toBeNull();
    expect(rows()).toHaveLength(2);
  });

  it('upserts instead of duplicating', async () => {
    await cache.set('/p/a', page('1'));
    await cache.set('/p/a', page('2'));
    expect(rows()).toHaveLength(1);
    expect((await cache.get('/p/a'))?.value).toEqual(page('2'));
  });

  it('delete removes only the ISR/SSG entry', async () => {
    await cache.set('/p/a', page('x'), 'cache');
    await cache.set('/p/a', { kind: 'FETCH' } as never, 'fetch');
    await cache.delete('/p/a');
    expect(await cache.get('/p/a', 'cache')).toBeNull();
    expect(await cache.get('/p/a', 'fetch')).not.toBeNull();
  });

  it('isolates builds: another build id never sees (or overwrites) an entry', async () => {
    await cache.set('/p/a', page('old'));
    process.env.OPEN_NEXT_BUILD_ID = 'build-B';
    expect(await cache.get('/p/a')).toBeNull();
    await cache.set('/p/a', page('new'));
    expect(rows().map((r) => r.build_id).sort()).toEqual(['build-A', 'build-B']);
    process.env.OPEN_NEXT_BUILD_ID = 'build-A';
    expect((await cache.get('/p/a'))?.value).toEqual(page('old'));
  });

  it('uses the OpenNext key layout (prefix/buildId/sha256.type)', () => {
    expect(cacheKey('/x', 'cache', 'b1')).toMatch(/^incremental-cache\/b1\/[0-9a-f]{64}\.cache$/);
    expect(cacheKey('/x', 'fetch')).toContain('/no-build-id/');
  });

  it('skips an oversize value, logging once, without failing', async () => {
    const big = page('x'.repeat(MAX_VALUE_BYTES + 10));
    await cache.set('/big', big);
    await cache.set('/big', big);
    expect(rows()).toHaveLength(0);
    expect(logged.filter((l) => String(l[0]).includes('too large'))).toHaveLength(1);
    // multi-byte text is measured in bytes
    await cache.set('/wide', page('þ'.repeat(MAX_VALUE_BYTES / 2 + 10)));
    expect(rows()).toHaveLength(0);
  });

  it('tolerates D1 errors and corrupt rows (miss / no-op, logged)', async () => {
    await cache.set('/p/a', page('x'));
    db.raw.prepare('UPDATE incremental_cache SET value = ?').run('{not json');
    expect(await cache.get('/p/a')).toBeNull();
    db.failing = true;
    expect(await cache.get('/p/a')).toBeNull();
    await expect(cache.set('/p/b', page('y'))).resolves.toBeUndefined();
    await expect(cache.delete('/p/a')).resolves.toBeUndefined();
    expect(logged.length).toBeGreaterThanOrEqual(4);
  });

  it('throws an ignorable error when the binding is missing (like the KV cache)', async () => {
    delete env.NEXT_INC_CACHE_D1;
    await expect(cache.get('/p/a')).rejects.toThrow('No D1 database');
  });
});

describe('deploy-time population (scripts/cf-populate-d1-cache.mjs)', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(path.join(os.tmpdir(), 'd1-cache-'));
    const put = (rel: string, body: string) => {
      mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      writeFileSync(path.join(dir, rel), body);
    };
    put('build-A/route-cache/APP_PAGE/abc/$/is.cache', JSON.stringify(page('<p>is</p>')));
    put('build-A/route-cache/APP_PAGE/abc/$/en.cache', JSON.stringify(page('<p>en</p>')));
    put('__fetch/build-A/deadbeef', JSON.stringify({ kind: 'FETCH', data: { body: 'x' } }));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const exec = (batch: { sql: string; params: unknown[] }[]) => {
    db.raw.exec('BEGIN');
    for (const s of batch) db.raw.prepare(s.sql).run(...(s.params as never[]));
    db.raw.exec('COMMIT');
  };

  it('writes entries the runtime finds, with the same keys', async () => {
    const assets = populateScript.collectCacheAssets(dir);
    expect(assets).toHaveLength(3);
    const result = await populateScript.populate({ assets, exec, log: () => undefined });
    expect(result.written).toBe(3);
    const hit = await cache.get('/route-cache/APP_PAGE/abc/$/is', 'cache');
    expect(hit?.value).toEqual(page('<p>is</p>'));
    expect(hit?.lastModified).toBeGreaterThan(0);
    expect((await cache.get('/deadbeef', 'fetch'))?.value).toEqual({ kind: 'FETCH', data: { body: 'x' } });
    // the script's key function and the runtime's agree
    expect(populateScript.cacheKey('/x', 'cache', 'b')).toBe(cacheKey('/x', 'cache', 'b'));
  });

  it('prunes rows of other builds only after being asked to', async () => {
    await cache.set('/stale', page('s')); // written by build-A... make it another build
    db.raw.prepare("UPDATE incremental_cache SET build_id = 'build-OLD'").run();
    const assets = populateScript.collectCacheAssets(dir);
    await populateScript.populate({ assets, exec, log: () => undefined });
    expect(rows().some((r) => r.build_id === 'build-OLD')).toBe(true);
    await populateScript.populate({ assets, exec, pruneOnly: true, log: () => undefined });
    expect(rows().map((r) => r.build_id)).toEqual(['build-A', 'build-A', 'build-A']);
  });

  it('skips oversize entries and bounds request size', () => {
    writeFileSync(path.join(dir, 'build-A', 'huge.cache'), JSON.stringify({ x: 'y'.repeat(MAX_VALUE_BYTES) }));
    const { statements, skipped } = populateScript.buildUpserts(populateScript.collectCacheAssets(dir));
    expect(statements).toHaveLength(3);
    expect(skipped).toHaveLength(1);
    const many = Array.from({ length: 45 }, () => ({ sql: 's', params: [], bytes: 10 }));
    expect(populateScript.planBatches(many).map((b: unknown[]) => b.length)).toEqual([20, 20, 5]);
    const bulky = Array.from({ length: 3 }, () => ({ sql: 's', params: [], bytes: 1_500_000 }));
    expect(populateScript.planBatches(bulky)).toHaveLength(3);
  });
});

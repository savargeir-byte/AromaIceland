/**
 * OpenNext incremental cache on Cloudflare D1 (Workers Free: Workers KV allows only 1,000
 * writes/day per account, which one deploy's cache population nearly exhausts; D1 allows
 * 100,000 rows written/day). Same semantics as OpenNext's kv-incremental-cache: the key is
 * `incremental-cache/<buildId>/<sha256(key)>.<cacheType>` so a new deploy never reads entries of
 * another build, `delete` only removes the ISR/SSG ("cache") entry, and every failure is logged
 * and swallowed so rendering never breaks (a miss simply renders).
 *
 * Table: cloudflare/migrations/0001_incremental_cache.sql. Deploy-time population:
 * scripts/cf-populate-d1-cache.mjs (writes the same keys). The class is instantiated outside a
 * request: the Cloudflare context and process.env are read lazily.
 */
import { createHash } from 'node:crypto';
import { error } from '@opennextjs/aws/adapters/logger.js';
import type { CacheEntryType, CacheValue, IncrementalCache, WithLastModified } from '@opennextjs/aws/types/overrides.js';
import { IgnorableError } from '@opennextjs/aws/utils/error.js';
import { getCloudflareContext } from '@opennextjs/cloudflare';

export const NAME = 'd1-incremental-cache';
export const BINDING_NAME = 'NEXT_INC_CACHE_D1';
export const TABLE = 'incremental_cache';
export const PREFIX = 'incremental-cache';
export const FALLBACK_BUILD_ID = 'no-build-id';
/** D1 rows and bound values are limited to about 2 MB; stay below it (bytes of the JSON text). */
export const MAX_VALUE_BYTES = 1_800_000;

/** The subset of the D1 binding used here (a real binding or the node:sqlite test fake). */
export interface D1CacheStatement {
  bind(...values: unknown[]): D1CacheStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}
export interface D1CacheDatabase {
  prepare(sql: string): D1CacheStatement;
}

/** Same key layout as OpenNext's computeCacheKey (build id isolates deploys). */
export function cacheKey(key: string, cacheType: CacheEntryType = 'cache', buildId: string = FALLBACK_BUILD_ID): string {
  const hash = createHash('sha256').update(key).digest('hex');
  return `${PREFIX}/${buildId}/${hash}.${cacheType}`.replace(/\/+/g, '/');
}

const warned = new Set<string>();
function warnOnce(id: string, message: string): void {
  if (warned.has(id)) return;
  warned.add(id);
  error(message);
}

function byteLength(text: string): number {
  // UTF-8 is at most 3 bytes per UTF-16 unit: only measure when it could matter.
  return text.length * 3 <= MAX_VALUE_BYTES ? text.length : new TextEncoder().encode(text).length;
}

class D1IncrementalCache implements IncrementalCache {
  readonly name = NAME;

  async get<CacheType extends CacheEntryType = 'cache'>(
    key: string,
    cacheType?: CacheType,
  ): Promise<WithLastModified<CacheValue<CacheType>> | null> {
    const db = this.db();
    try {
      const row = await db
        .prepare(`SELECT value, last_modified FROM ${TABLE} WHERE key = ?`)
        .bind(this.rowKey(key, cacheType))
        .first<{ value: string; last_modified: number }>();
      if (!row) return null;
      return { value: JSON.parse(row.value) as CacheValue<CacheType>, lastModified: Number(row.last_modified) };
    } catch (e) {
      error('Failed to get from cache', e);
      return null;
    }
  }

  async set<CacheType extends CacheEntryType = 'cache'>(key: string, value: CacheValue<CacheType>, cacheType?: CacheType): Promise<void> {
    const db = this.db();
    try {
      const json = JSON.stringify(value);
      if (byteLength(json) > MAX_VALUE_BYTES) {
        warnOnce(key, `Cache entry too large for D1, not cached: ${key}`);
        return;
      }
      await db
        .prepare(
          `INSERT INTO ${TABLE} (key, value, last_modified, build_id) VALUES (?1, ?2, ?3, ?4)
           ON CONFLICT(key) DO UPDATE SET value = excluded.value, last_modified = excluded.last_modified, build_id = excluded.build_id`,
        )
        // `Date.now()` is the time of the last IO in Workers, as in the KV implementation.
        .bind(this.rowKey(key, cacheType), json, Date.now(), this.buildId())
        .run();
    } catch (e) {
      error('Failed to set to cache', e);
    }
  }

  async delete(key: string): Promise<void> {
    const db = this.db();
    try {
      // Only the ISR/SSG cache gets deleted.
      await db.prepare(`DELETE FROM ${TABLE} WHERE key = ?`).bind(this.rowKey(key, 'cache')).run();
    } catch (e) {
      error('Failed to delete from cache', e);
    }
  }

  private db(): D1CacheDatabase {
    const db = (getCloudflareContext().env as unknown as Record<string, D1CacheDatabase | undefined>)[BINDING_NAME];
    if (!db) throw new IgnorableError('No D1 database for the incremental cache');
    return db;
  }

  private buildId(): string {
    return process.env.OPEN_NEXT_BUILD_ID ?? FALLBACK_BUILD_ID;
  }

  private rowKey(key: string, cacheType?: CacheEntryType): string {
    return cacheKey(key, cacheType, this.buildId());
  }
}

const d1IncrementalCache = new D1IncrementalCache();
export default d1IncrementalCache;

import type { KvLike } from './database';

/**
 * Last-valid public content snapshot for D1 outages (M04.2).
 *
 * Every successful PUBLIC read of the D1 provider may refresh a JSON copy of its result
 * in Workers KV (`aromaiceland-web-cache`, keys under `content-snapshot/v1/`). When a
 * later D1 read fails, the provider answers from that copy instead of failing the
 * render, so a re-rendered page shows the last valid content and is never replaced by an
 * error page. Rendered pages themselves stay in the OpenNext incremental cache as before.
 *
 * KV write budget (Workers Free: 1,000 writes/day, shared with the incremental cache):
 *  - provider results are cached by Next (`unstable_cache`), so D1 is read, and a snapshot
 *    considered, only when that data cache is rebuilt;
 *  - a snapshot is written only when the content CHANGED since the stored copy, and at
 *    most once per key per interval (CONTENT_SNAPSHOT_INTERVAL_SECONDS, default 6 h);
 *  - about 28 keys (14 methods × 2 locales): at most ~112 writes/day at the default
 *    interval even if content changed constantly, 0 when nothing changes.
 *
 * Privacy: only the public provider output is stored (published, approval-verified
 * content). Draft-preview reads never call this module, and the website has no binding
 * to private order data (DECISIONS D-005).
 */

export const SNAPSHOT_PREFIX = 'content-snapshot/v1/';

export function snapshotIntervalSeconds(raw: string | undefined = process.env.CONTENT_SNAPSHOT_INTERVAL_SECONDS): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 900 && n <= 7 * 86_400 ? n : 6 * 3600;
}

interface StoredSnapshot {
  savedAt: number;
  hash: string;
  data: unknown;
}

/** FNV-1a (32-bit) over the JSON text: cheap change detection, not a security hash. */
export function contentHash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${(h >>> 0).toString(16).padStart(8, '0')}:${text.length}`;
}

export interface SnapshotOptions {
  store: () => Promise<KvLike | null>;
  intervalSeconds: number;
  now?: () => number;
  /** Defers a write so the response is not delayed (ctx.waitUntil in the Worker). */
  background?: (work: Promise<unknown>) => Promise<void> | void;
  log?: (message: string, detail?: unknown) => void;
}

export interface SnapshotKeeper {
  /** Record a successful public result (throttled, change-detected, never throws). */
  remember(key: string, data: unknown): Promise<void>;
  /** The last stored result, or undefined when none exists or KV is unreachable. */
  recall<T>(key: string): Promise<T | undefined>;
}

export function createSnapshotKeeper(opts: SnapshotOptions): SnapshotKeeper {
  const now = opts.now ?? Date.now;
  const log = opts.log ?? ((m, d) => console.warn(m, d ?? ''));
  /** Per-isolate memory of what is stored, so unchanged content costs no KV read either. */
  const known = new Map<string, { savedAt: number; hash: string }>();

  async function readStored(store: KvLike, key: string): Promise<StoredSnapshot | null> {
    const raw = await store.get(SNAPSHOT_PREFIX + key, 'text');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSnapshot;
    return parsed && typeof parsed.savedAt === 'number' && typeof parsed.hash === 'string' ? parsed : null;
  }

  return {
    async remember(key, data) {
      try {
        const store = await opts.store();
        if (!store) return;
        const text = JSON.stringify(data);
        if (text === undefined) return;
        const hash = contentHash(text);
        let meta = known.get(key);
        if (meta?.hash === hash) return;
        if (!meta) {
          const stored = await readStored(store, key).catch(() => null);
          meta = stored ? { savedAt: stored.savedAt, hash: stored.hash } : { savedAt: 0, hash: '' };
          known.set(key, meta);
          if (meta.hash === hash) return;
        }
        const t = now();
        // Nothing stored yet: write at once; otherwise at most once per interval.
        if (meta.hash !== '' && t - meta.savedAt < opts.intervalSeconds * 1000) return;
        known.set(key, { savedAt: t, hash });
        const body = `{"savedAt":${t},"hash":${JSON.stringify(hash)},"data":${text}}`;
        const write = store.put(SNAPSHOT_PREFIX + key, body);
        if (opts.background) await opts.background(write);
        else await write;
      } catch (error) {
        log('[d1] snapshot write skipped', error instanceof Error ? error.message : error);
      }
    },

    async recall<T>(key: string) {
      try {
        const store = await opts.store();
        if (!store) return undefined;
        const stored = await readStored(store, key);
        return stored ? (stored.data as T) : undefined;
      } catch (error) {
        log('[d1] snapshot read failed', error instanceof Error ? error.message : error);
        return undefined;
      }
    },
  };
}

/**
 * Run a public D1 read; on success remember it, on failure answer from the snapshot.
 * Without a snapshot the original error is re-thrown (Next keeps the previously
 * rendered page when a background re-render fails).
 */
export async function withSnapshot<T>(
  keeper: SnapshotKeeper,
  key: string,
  read: () => Promise<T>,
  opts: { remember?: boolean } = {},
): Promise<T> {
  let result: T;
  try {
    result = await read();
  } catch (error) {
    const fallback = await keeper.recall<T>(key);
    if (fallback !== undefined) {
      console.warn(`[d1] content database unavailable, serving the last valid snapshot for ${key}`, error instanceof Error ? error.message : error);
      return fallback;
    }
    throw error;
  }
  // The provider remembers inside its data cache (only when D1 was actually read).
  if (opts.remember !== false) await keeper.remember(key, result);
  return result;
}

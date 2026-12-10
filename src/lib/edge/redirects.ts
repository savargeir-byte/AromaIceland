/**
 * Redirects from the D1 `redirects` table (CMS: /api/redirects), applied in the Worker entry
 * (cloudflare/worker.ts) BEFORE the Next.js server starts.
 *
 * Source of truth: D1 rows with `active = 1` in source order. They are loaded at most once per
 * invalidation, never per request:
 *   isolate memory (REDIRECT_MEMO_SECONDS) -> Workers KV key `redirects/v1` -> D1 (then written to
 *   KV with a 24 h expiry) -> the build-time list (content-import/redirects.json, bundled), used
 *   when D1 and KV are both unavailable.
 * The CMS tells the website about a change with the tag `redirects`
 * (POST /api/revalidate, src/lib/revalidate.ts); the route deletes the KV key, so the next
 * lookup reads D1 again. Other isolates pick it up when their memo expires (at most
 * REDIRECT_MEMO_SECONDS later).
 *
 * Pure and dependency-free (runs in the Worker entry and in unit tests).
 */

export const REDIRECT_KV_KEY = 'redirects/v1';
export const REDIRECT_MEMO_SECONDS = 30;
export const REDIRECT_KV_TTL_SECONDS = 24 * 3600;

export interface RedirectRule {
  to: string;
  permanent: boolean;
}
export type RedirectMap = Map<string, RedirectRule>;

/** Row shape of the D1 `redirects` table that the website reads. */
export interface RedirectRow {
  from_path: string;
  to_path: string;
  permanent: number;
  active?: number;
}

/** A build-time rule (content-import/redirects.json). */
export interface FallbackRedirect {
  source: string;
  destination: string;
  permanent: boolean;
}

/** Lookup key: no trailing slash (except the root), percent-escapes decoded when valid. */
export function normalizeRedirectPath(pathname: string): string {
  let p = pathname;
  try {
    p = decodeURI(pathname);
  } catch {
    // keep the raw path
  }
  return p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p;
}

/** A target the CMS may store: a site path, or an https URL (never `//host` or javascript:). */
export function isSafeTarget(to: string): boolean {
  return /^\/(?!\/)[^\s]*$/.test(to) || /^https:\/\/[^\s]+$/.test(to);
}

export function buildRedirectMap(rows: readonly RedirectRow[]): RedirectMap {
  const map: RedirectMap = new Map();
  for (const r of rows) {
    if (r.active === 0 || !r.from_path.startsWith('/') || !isSafeTarget(r.to_path)) continue;
    const from = normalizeRedirectPath(r.from_path);
    if (from === normalizeRedirectPath(r.to_path) || map.has(from)) continue;
    map.set(from, { to: r.to_path, permanent: r.permanent !== 0 });
  }
  return map;
}

export function mapFromFallback(list: readonly FallbackRedirect[]): RedirectMap {
  return buildRedirectMap(list.map((r) => ({ from_path: r.source, to_path: r.destination, permanent: r.permanent ? 1 : 0 })));
}

export function lookupRedirect(map: RedirectMap, pathname: string): RedirectRule | undefined {
  return map.get(normalizeRedirectPath(pathname));
}

/** The query string of the request is kept unless the target has its own. */
export function redirectLocation(rule: RedirectRule, requestUrl: URL): string {
  if (rule.to.startsWith('https://')) return rule.to;
  return rule.to.includes('?') ? rule.to : `${rule.to}${requestUrl.search}`;
}

/** Paths the redirect layer never looks at (assets, the API, Next internals). */
export function skipsRedirects(pathname: string): boolean {
  return /^\/(?:api|_next|_img|media|og|studio)(?:\/|$)/.test(pathname);
}

export interface KvReadWrite {
  get(key: string, type: 'text'): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
}
export interface D1Reader {
  prepare(sql: string): { all<T>(): Promise<{ results: T[] }> };
}

export interface RedirectStoreDeps {
  kv?: KvReadWrite | null;
  db?: D1Reader | null;
  fallback: readonly FallbackRedirect[];
  now?: () => number;
  /** Keeps a KV write alive after the response (ctx.waitUntil). */
  background?: (work: Promise<unknown>) => void;
  log?: (message: string) => void;
}

const SQL = 'SELECT from_path, to_path, permanent FROM redirects WHERE active = 1 ORDER BY position, id';

export function createRedirectStore(deps: RedirectStoreDeps) {
  const now = deps.now ?? Date.now;
  const log = deps.log ?? ((m: string) => console.warn(m));
  let memo: { map: RedirectMap; until: number } | null = null;

  async function load(bg?: (work: Promise<unknown>) => void): Promise<{ map: RedirectMap; cacheable: boolean }> {
    if (deps.kv) {
      try {
        const raw = await deps.kv.get(REDIRECT_KV_KEY, 'text');
        if (raw) {
          const rows = JSON.parse(raw) as RedirectRow[];
          if (Array.isArray(rows)) return { map: buildRedirectMap(rows), cacheable: true };
        }
      } catch (error) {
        log(`[redirects] KV read failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (deps.db) {
      try {
        const { results } = await deps.db.prepare(SQL).all<RedirectRow>();
        const rows = results.map((r) => ({ from_path: r.from_path, to_path: r.to_path, permanent: r.permanent }));
        if (deps.kv) {
          const write = Promise.resolve(deps.kv.put(REDIRECT_KV_KEY, JSON.stringify(rows), { expirationTtl: REDIRECT_KV_TTL_SECONDS })).catch((e) =>
            log(`[redirects] KV write failed: ${e instanceof Error ? e.message : String(e)}`),
          );
          if (bg) bg(write);
          else await write;
        }
        return { map: buildRedirectMap(rows), cacheable: true };
      } catch (error) {
        log(`[redirects] D1 read failed, using the build-time list: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    return { map: mapFromFallback(deps.fallback), cacheable: false };
  }

  return {
    /** The current map. A fallback map is only memoised briefly so D1 is retried soon. */
    async get(background?: (work: Promise<unknown>) => void): Promise<RedirectMap> {
      const t = now();
      if (memo && memo.until > t) return memo.map;
      const { map, cacheable } = await load(background ?? deps.background);
      memo = { map, until: t + (cacheable ? REDIRECT_MEMO_SECONDS : 5) * 1000 };
      return map;
    },
    forget() {
      memo = null;
    },
  };
}

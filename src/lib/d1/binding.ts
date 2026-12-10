import 'server-only';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import type { D1DatabaseLike, D1WritableDatabaseLike, KvLike, KvMediaLike } from './database';

/**
 * Cloudflare bindings of the `aromaiceland-web` Worker (top level of wrangler.jsonc).
 *
 * `getCloudflareContext({ async: true })` works in every phase:
 *  - in the deployed Worker it returns the request's `env`;
 *  - during `next build` (static generation) OpenNext asks wrangler's `getPlatformProxy`
 *    for the bindings of wrangler.jsonc (top level, or the env in NEXT_DEV_WRANGLER_ENV).
 *    The content database is declared with `"remote": true`, so prerendered pages are
 *    built from the real `aromaiceland-db`, not from an empty local copy.
 *
 * Only these bindings are read. There is no binding to the private orders database
 * (DECISIONS D-005) and the website never writes to `DB` (D-003).
 */
interface WebBindings {
  /** Content D1 `aromaiceland-db` (read-only use). */
  DB?: D1DatabaseLike;
  /** KV `aromaiceland-media`: CMS uploads after the migration (read-only use). */
  MEDIA?: KvMediaLike;
  /** KV `aromaiceland-web-cache`: redirect map and content snapshot (the OpenNext incremental cache is D1, NEXT_INC_CACHE_D1). */
  NEXT_INC_CACHE_KV?: KvLike;
  /** D1 `aromaiceland-web-tags`: OpenNext tag cache; also stores CMS revalidation nonces. */
  NEXT_TAG_CACHE_D1?: D1WritableDatabaseLike;
}

interface ContextLike {
  env: WebBindings;
  ctx?: { waitUntil(promise: Promise<unknown>): void };
}

async function context(): Promise<ContextLike> {
  return (await getCloudflareContext({ async: true })) as unknown as ContextLike;
}

export async function contentDatabase(): Promise<D1DatabaseLike> {
  const db = (await context()).env.DB;
  if (!db) throw new Error('[d1] The DB binding (aromaiceland-db) is not configured for this Worker.');
  return db;
}

export async function snapshotStore(): Promise<KvLike | null> {
  try {
    return (await context()).env.NEXT_INC_CACHE_KV ?? null;
  } catch {
    return null;
  }
}

export async function mediaStore(): Promise<KvMediaLike | null> {
  return (await context()).env.MEDIA ?? null;
}

export async function tagCacheDatabase(): Promise<D1WritableDatabaseLike | null> {
  try {
    return (await context()).env.NEXT_TAG_CACHE_D1 ?? null;
  } catch {
    return null;
  }
}

/** Keep background work (snapshot writes) alive after the response without delaying it. */
export async function runInBackground(work: Promise<unknown>): Promise<void> {
  const safe = work.catch((error) => console.warn('[d1] background task failed', error instanceof Error ? error.message : error));
  try {
    const ctx = (await context()).ctx;
    if (ctx?.waitUntil) {
      ctx.waitUntil(safe);
      return;
    }
  } catch {
    // No Cloudflare context (build or tests): finish the work inline.
  }
  await safe;
}

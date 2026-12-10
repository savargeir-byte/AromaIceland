import type { D1WritableDatabaseLike } from '@/lib/d1/database';
import { REVALIDATE_MAX_SKEW_SECONDS } from '@/lib/cms-signature';

/**
 * One-time use of CMS revalidation nonces (replay protection).
 *
 * Stored in the website Worker's OWN cache database (`aromaiceland-web-tags`, binding
 * NEXT_TAG_CACHE_D1), never in the content database. A nonce only has to be remembered
 * for as long as its signed timestamp is accepted (±300 s), so rows older than twice that
 * window are deleted on the way. Without that binding (tests, `next dev`) an in-memory
 * set of the current isolate is used.
 */
const memory = new Map<string, number>();

const CREATE = 'CREATE TABLE IF NOT EXISTS cms_revalidate_nonces (nonce TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)';
const PURGE = 'DELETE FROM cms_revalidate_nonces WHERE expires_at < ?';
const INSERT = 'INSERT OR IGNORE INTO cms_revalidate_nonces (nonce, expires_at) VALUES (?, ?)';

/** True when the nonce had not been used before (and is now recorded). */
export async function claimNonce(db: D1WritableDatabaseLike | null, nonce: string, nowSeconds = Math.floor(Date.now() / 1000)): Promise<boolean> {
  const expiresAt = nowSeconds + 2 * REVALIDATE_MAX_SKEW_SECONDS;
  if (!db) {
    for (const [n, exp] of memory) if (exp < nowSeconds) memory.delete(n);
    if (memory.has(nonce)) return false;
    memory.set(nonce, expiresAt);
    return true;
  }
  await db.prepare(CREATE).run();
  await db.prepare(PURGE).bind(nowSeconds).run();
  const result = await db.prepare(INSERT).bind(nonce, expiresAt).run();
  return (result.meta?.changes ?? 0) > 0;
}

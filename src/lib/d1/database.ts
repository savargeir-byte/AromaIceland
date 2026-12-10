/**
 * The subset of Cloudflare's D1 client API the website uses (read-only).
 *
 * Declared here instead of importing `@cloudflare/workers-types`, so the same code runs
 * against the real binding in the Worker and against the `node:sqlite` adapter in the
 * unit tests (tests/unit/helpers/d1-sqlite.ts). The website never writes to the content
 * database (DECISIONS D-003): only `prepare → bind → all/first` and `batch` of reads.
 */

export interface D1ResultLike<T> {
  results: T[];
  success: boolean;
  meta?: unknown;
}

export interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  all<T = Record<string, unknown>>(): Promise<D1ResultLike<T>>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
}

export interface D1DatabaseLike {
  prepare(sql: string): D1StatementLike;
  batch<T = Record<string, unknown>>(statements: D1StatementLike[]): Promise<D1ResultLike<T>[]>;
}

/**
 * Writable statements, used ONLY on the Worker's own cache database (`NEXT_TAG_CACHE_D1`)
 * for CMS revalidation nonces. Never on the content database.
 */
export interface D1WritableStatementLike {
  bind(...values: unknown[]): D1WritableStatementLike;
  run(): Promise<{ meta?: { changes?: number } }>;
}

export interface D1WritableDatabaseLike {
  prepare(sql: string): D1WritableStatementLike;
}

/** Minimal Workers KV surface used for the outage snapshot and media uploads. */
export interface KvLike {
  get(key: string, type: 'text'): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number; metadata?: unknown }): Promise<void>;
  delete?(key: string): Promise<void>;
}

export interface KvMediaLike {
  getWithMetadata<M = unknown>(key: string, type: 'arrayBuffer'): Promise<{ value: ArrayBuffer | null; metadata: M | null }>;
}

/** Runs `all()` on a batch and returns the rows of each statement, in order. */
export async function batchRows(db: D1DatabaseLike, statements: D1StatementLike[]): Promise<Record<string, unknown>[][]> {
  if (statements.length === 0) return [];
  const results = await db.batch(statements);
  return results.map((r) => r.results ?? []);
}

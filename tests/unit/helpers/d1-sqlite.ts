import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import type { D1DatabaseLike, D1ResultLike, D1StatementLike, D1WritableDatabaseLike, D1WritableStatementLike } from '@/lib/d1/database';

/**
 * Thin D1 look-alike over Node's built-in `node:sqlite` (no native dependencies), for unit
 * tests of the read-only D1 repository. Mirrors the parts of D1's API the website uses:
 * prepare → bind → all / first / run, and batch (executed in one transaction, like D1).
 */

/** The canonical schema (DECISIONS D-003): migrations live in the CMS repository. */
export const CMS_MIGRATIONS_DIR = process.env.CMS_MIGRATIONS_DIR ?? 'C:/GitHub/AromeIce_CMS/db/migrations';

const toSql = (v: unknown): SQLInputValue => {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  return v as SQLInputValue;
};

class Statement implements D1StatementLike, D1WritableStatementLike {
  constructor(
    private readonly db: SqliteD1,
    readonly sql: string,
    readonly params: unknown[] = [],
  ) {}

  bind(...values: unknown[]): Statement {
    return new Statement(this.db, this.sql, values);
  }

  rows<T>(): T[] {
    this.db.queries.push(this.sql);
    if (this.db.failing) throw new Error('D1_ERROR: simulated outage');
    return this.db.raw.prepare(this.sql).all(...this.params.map(toSql)) as T[];
  }

  async all<T = Record<string, unknown>>(): Promise<D1ResultLike<T>> {
    return { results: this.rows<T>().map((r) => ({ ...r })), success: true };
  }

  async first<T = Record<string, unknown>>(): Promise<T | null> {
    const row = this.rows<T>()[0];
    return row ? { ...row } : null;
  }

  async run(): Promise<{ meta: { changes: number } }> {
    this.db.queries.push(this.sql);
    if (this.db.failing) throw new Error('D1_ERROR: simulated outage');
    const r = this.db.raw.prepare(this.sql).run(...this.params.map(toSql));
    return { meta: { changes: Number(r.changes) } };
  }
}

export class SqliteD1 implements D1DatabaseLike, D1WritableDatabaseLike {
  readonly raw: DatabaseSync;
  /** Every SQL text executed, for assertions on round trips and parameterization. */
  readonly queries: string[] = [];
  /** Set to simulate a D1 outage: every statement throws. */
  failing = false;
  batches = 0;

  constructor() {
    this.raw = new DatabaseSync(':memory:');
    this.raw.exec('PRAGMA foreign_keys = ON');
  }

  prepare(sql: string): Statement {
    return new Statement(this, sql);
  }

  async batch<T = Record<string, unknown>>(statements: D1StatementLike[]): Promise<D1ResultLike<T>[]> {
    this.batches++;
    if (this.failing) throw new Error('D1_ERROR: simulated outage');
    this.raw.exec('BEGIN');
    try {
      const out = statements.map((s) => ({ results: (s as Statement).rows<T>().map((r) => ({ ...r })), success: true }));
      this.raw.exec('COMMIT');
      return out;
    } catch (error) {
      this.raw.exec('ROLLBACK');
      throw error;
    }
  }

  exec(sql: string): void {
    this.raw.exec(sql);
  }
}

/** Applies the CMS repository's real migrations, in file-name order. */
export function migratedDatabase(dir = CMS_MIGRATIONS_DIR): SqliteD1 {
  const db = new SqliteD1();
  for (const file of migrationFiles(dir)) db.exec(readFileSync(path.join(dir, file), 'utf8'));
  return db;
}

export function migrationFiles(dir = CMS_MIGRATIONS_DIR): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /^\d+.*\.sql$/.test(f))
    .sort();
}

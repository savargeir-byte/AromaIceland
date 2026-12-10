/**
 * Deploy-time population of the D1 incremental cache (cloudflare/d1-incremental-cache.ts).
 *
 * `opennextjs-cloudflare deploy` only populates the built-in caches (KV / R2 / static assets), so
 * with the D1 cache this step copies the prerendered pages and fetch-cache entries from
 * `.open-next/cache` into the table `incremental_cache` of the D1 binding NEXT_INC_CACHE_D1
 * (about 160 entries = about 320 D1 row writes per deploy, 0 KV writes). The keys, values and
 * last-modified times match what OpenNext's KV population would have stored, so the runtime finds
 * them: `incremental-cache/<buildId>/<sha256(key)>.<cache|fetch>`.
 *
 * Usage (after `opennextjs-cloudflare build`, before `opennextjs-cloudflare deploy`):
 *   node scripts/cf-populate-d1-cache.mjs             create the table if needed, upsert the build's entries
 *   node scripts/cf-populate-d1-cache.mjs --prune-only  after a successful deploy: delete rows of other builds
 *   options: --env <wrangler env>  --cache-dir <dir>  --dry-run
 *
 * Talks to the D1 REST API (POST /accounts/<id>/d1/database/<id>/query) with CLOUDFLARE_API_TOKEN
 * (and CLOUDFLARE_ACCOUNT_ID; when unset and the token sees exactly one account, that one). The REST
 * API is used instead of `wrangler d1 execute --file` because D1 rejects SQL statements over 100 KB
 * and prerendered pages are up to ~730 KB; bound parameters are not subject to that limit.
 * Never prints the token.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readWranglerConfig, wranglerTarget } from './lib/wrangler-config.mjs';

export const BINDING = 'NEXT_INC_CACHE_D1';
export const TABLE = 'incremental_cache';
const PREFIX = 'incremental-cache';
/** Same limit as the runtime (cloudflare/d1-incremental-cache.ts). */
export const MAX_VALUE_BYTES = 1_800_000;
const MAX_BATCH_STATEMENTS = 20;
const MAX_BATCH_BYTES = 2_000_000;

export function cacheKey(key, cacheType, buildId) {
  const hash = createHash('sha256').update(key).digest('hex');
  return `${PREFIX}/${buildId}/${hash}.${cacheType}`.replace(/\/+/g, '/');
}

/** Mirrors @opennextjs/cloudflare getCacheAssets(): every file under <cacheDir>. */
export function collectCacheAssets(cacheDir) {
  const assets = [];
  for (const entry of readdirSync(cacheDir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const fullPath = path.join(entry.parentPath, entry.name);
    const relative = path.relative(cacheDir, fullPath).split(path.sep).join('/');
    if (relative.startsWith('__fetch')) {
      const [, buildId, ...parts] = relative.split('/');
      if (!buildId || parts.length === 0) throw new Error(`Invalid cache asset path: ${relative}`);
      assets.push({ fullPath, key: `/${parts.join('/')}`, buildId, cacheType: 'fetch' });
    } else {
      const [buildId, ...parts] = relative.slice(0, -'.cache'.length).split('/');
      if (!relative.endsWith('.cache') || !buildId || parts.length === 0) throw new Error(`Invalid cache asset path: ${relative}`);
      assets.push({ fullPath, key: `/${parts.join('/')}`, buildId, cacheType: 'cache' });
    }
  }
  return assets;
}

const UPSERT = `INSERT INTO ${TABLE} (key, value, last_modified, build_id) VALUES (?1, ?2, ?3, ?4)
  ON CONFLICT(key) DO UPDATE SET value = excluded.value, last_modified = excluded.last_modified, build_id = excluded.build_id`;

/** One upsert statement per asset; oversize or unreadable entries are skipped (listed in `skipped`). */
export function buildUpserts(assets) {
  const statements = [];
  const skipped = [];
  for (const asset of assets) {
    const value = readFileSync(asset.fullPath, 'utf8');
    if (Buffer.byteLength(value) > MAX_VALUE_BYTES) {
      skipped.push(`${asset.key} (too large)`);
      continue;
    }
    try {
      JSON.parse(value);
    } catch {
      skipped.push(`${asset.key} (not JSON)`);
      continue;
    }
    // The prerender time stands in for OpenNext's build timestamp: on-demand revalidations after
    // the build still invalidate these entries.
    const lastModified = Math.round(statSync(asset.fullPath).mtimeMs);
    statements.push({ sql: UPSERT, params: [cacheKey(asset.key, asset.cacheType, asset.buildId), value, lastModified, asset.buildId], bytes: value.length });
  }
  return { statements, skipped };
}

/** Groups statements into REST requests of bounded size. */
export function planBatches(statements) {
  const batches = [];
  let current = [];
  let bytes = 0;
  for (const s of statements) {
    if (current.length > 0 && (current.length >= MAX_BATCH_STATEMENTS || bytes + s.bytes > MAX_BATCH_BYTES)) {
      batches.push(current);
      current = [];
      bytes = 0;
    }
    current.push({ sql: s.sql, params: s.params });
    bytes += s.bytes;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

/** DELETE of every row that does not belong to one of the current builds. */
export function pruneStatement(buildIds) {
  const marks = buildIds.map((_, i) => `?${i + 1}`).join(', ');
  return { sql: `DELETE FROM ${TABLE} WHERE build_id IS NULL OR build_id NOT IN (${marks})`, params: buildIds };
}

/** The migration with its comment lines removed (D1's REST API takes plain statements). */
export function migrationSql() {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'cloudflare', 'migrations', '0001_incremental_cache.sql');
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .trim();
}

/**
 * Populates through `exec(batch)`, a function that runs an array of { sql, params } as one
 * transaction. Returns counts. `prune` also deletes the rows of other builds.
 */
export async function populate({ assets, exec, prune = false, pruneOnly = false, log = console.log }) {
  const buildIds = [...new Set(assets.map((a) => a.buildId))];
  if (buildIds.length === 0) throw new Error('No cache assets found: run `opennextjs-cloudflare build` first.');
  let written = 0;
  let skipped = [];
  if (!pruneOnly) {
    const built = buildUpserts(assets);
    skipped = built.skipped;
    for (const batch of planBatches(built.statements)) {
      await exec(batch);
      written += batch.length;
    }
    log(`D1 incremental cache: ${written} entries upserted for build ${buildIds.join(', ')}${skipped.length ? `, ${skipped.length} skipped` : ''}.`);
    for (const s of skipped) log(`  skipped ${s}`);
  }
  if (prune || pruneOnly) {
    await exec([pruneStatement(buildIds)]);
    log(`D1 incremental cache: rows of builds other than ${buildIds.join(', ')} deleted.`);
  }
  return { written, skipped, buildIds };
}

async function sleep(ms) {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function restClient({ token, accountId, databaseId }) {
  const base = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
  return async function query(body) {
    for (let attempt = 0; ; attempt++) {
      let res;
      try {
        res = await fetch(base, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
      } catch (e) {
        if (attempt < 5) {
          await sleep(500 * 2 ** attempt);
          continue;
        }
        throw new Error(`D1 REST request failed: ${e instanceof Error ? e.message : String(e)}`);
      }
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) return json.result;
      if ((res.status === 429 || res.status >= 500) && attempt < 5) {
        await sleep(500 * 2 ** attempt);
        continue;
      }
      const errors = (json?.errors ?? []).map((e) => `${e.code}: ${e.message}`).join('; ');
      throw new Error(`D1 REST query failed (HTTP ${res.status}) ${errors}`);
    }
  };
}

async function resolveAccountId(token) {
  if (process.env.CLOUDFLARE_ACCOUNT_ID) return process.env.CLOUDFLARE_ACCOUNT_ID;
  const res = await fetch('https://api.cloudflare.com/client/v4/accounts', { headers: { authorization: `Bearer ${token}` } });
  const json = await res.json().catch(() => null);
  const accounts = json?.result ?? [];
  if (accounts.length !== 1) throw new Error('Set CLOUDFLARE_ACCOUNT_ID: the API token does not see exactly one account.');
  return accounts[0].id;
}

async function main() {
  const argv = process.argv.slice(2);
  const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined);
  const cacheDir = option('--cache-dir') ?? '.open-next/cache';
  const target = wranglerTarget(readWranglerConfig(), option('--env') ?? '');
  const binding = target?.d1_databases?.find((d) => d.binding === BINDING);
  if (!binding) throw new Error(`wrangler.jsonc has no D1 binding ${BINDING}.`);
  const assets = collectCacheAssets(cacheDir);
  const pruneOnly = argv.includes('--prune-only');
  const options = { assets, prune: false, pruneOnly };

  if (argv.includes('--dry-run')) {
    const { statements, skipped } = buildUpserts(assets);
    console.log(`dry run: ${statements.length} entries in ${planBatches(statements).length} requests for D1 ${binding.database_name}, ${skipped.length} skipped; prune-only=${pruneOnly}.`);
    return;
  }

  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!token) throw new Error('CLOUDFLARE_API_TOKEN is not set (needed for the D1 REST API).');
  const query = restClient({ token, accountId: await resolveAccountId(token), databaseId: binding.database_id });
  if (!pruneOnly) await query({ sql: migrationSql() });
  await populate({ ...options, exec: (batch) => query({ batch }) });
  if (!pruneOnly) console.log('Prune the older builds after a successful deploy: node scripts/cf-populate-d1-cache.mjs --prune-only');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(`cf-populate-d1-cache: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  });
}

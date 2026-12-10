-- OpenNext incremental cache on D1 (cloudflare/d1-incremental-cache.ts), in the Worker's own
-- database `aromaiceland-web-tags` (binding NEXT_INC_CACHE_D1). Idempotent.
--   key           incremental-cache/<buildId>/<sha256(cache key)>.<cache|fetch|composable>
--   value         JSON of the OpenNext cache value (one row per entry, below D1's ~2 MB row limit)
--   last_modified ms since epoch (written by the runtime, or the prerender time at deploy)
--   build_id      lets a deploy delete the rows of older builds
CREATE TABLE IF NOT EXISTS incremental_cache (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  last_modified INTEGER NOT NULL,
  build_id TEXT
);

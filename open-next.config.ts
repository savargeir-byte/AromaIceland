import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import kvIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache';
import doQueue from '@opennextjs/cloudflare/overrides/queue/do-queue';
import d1NextTagCache from '@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache';

/**
 * Cloudflare Workers (OpenNext). Every binding has a Workers Free allowance, so there is
 * no recurring cost: ISR pages and the Sanity data cache live in Workers KV, the
 * webhook's revalidateTag() is recorded in D1, and time-based revalidation (the
 * 10-minute safety net) runs through a SQLite Durable Object queue.
 * Cache interception answers cached ISR/SSG pages without starting the Next server,
 * which keeps CPU per request low (Workers Free allows 10 ms).
 */
const config = defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  tagCache: d1NextTagCache,
  queue: doQueue,
  enableCacheInterception: true,
});

// Image variants + IMAGE_LOADER=cdn before next build (no image optimiser on Workers).
config.buildCommand = 'node scripts/cf-build.mjs';

export default config;

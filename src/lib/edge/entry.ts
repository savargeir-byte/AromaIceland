import { canonicalHostOf, indexingDecision, NOINDEX_HEADER_VALUE } from '../seo-indexing';
import { createEdgeCache, type CacheLike } from './html-cache';
import { countablePage, countPageView, type CounterDb } from './page-counter';
import { analyticsConfigResponse, ANALYTICS_CONFIG_PATH, type SettingsDb } from './analytics-config';
import { serveMediaUpload } from './media';
import type { KvMediaLike } from '../d1/database';
import { createRedirectStore, lookupRedirect, redirectLocation, skipsRedirects, type D1Reader, type FallbackRedirect, type KvReadWrite } from './redirects';

/**
 * What the Worker entry (cloudflare/worker.ts) adds in front of the OpenNext handler:
 *   1. D1 redirects (CONTENT_SOURCE=d1 only), see ./redirects.ts;
 *   2. the edge HTML cache on a custom domain, see ./html-cache.ts (global generation: below);
 *   3. the anonymous aggregate page counter (./page-counter.ts), after the cache so hits count too;
 *   4. GET /api/analytics-config: the GA4 id from the CMS settings (./analytics-config.ts);
 *   5. GET /media/u/**: CMS uploads straight from KV + the Cache API (./media.ts), never through Next.
 * Everything else, and every failure of either layer, falls through to the OpenNext handler.
 */

export interface EdgeEnv {
  CONTENT_SOURCE?: string;
  NEXT_PUBLIC_SITE_ENV?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  DEPLOY_ENV?: string;
  SITE_INDEXING_APPROVED?: string;
  DB?: D1Reader;
  NEXT_INC_CACHE_KV?: KvReadWrite;
  /** Aggregate page counter database (aromaiceland-analytics). */
  ANALYTICS?: CounterDb;
  NEXT_PUBLIC_GA4_ID?: string;
  /** CMS uploads (read-only KV aromaiceland-media). */
  MEDIA?: KvMediaLike;
  /** revalidateTag() timestamps (OpenNext D1 tag cache, table `revalidations`). */
  NEXT_TAG_CACHE_D1?: D1Reader;
  /** wrangler.jsonc `version_metadata`. */
  CF_VERSION_METADATA?: { id?: string };
}

export interface EdgeContext {
  waitUntil(promise: Promise<unknown>): void;
}

export interface EdgeOptions {
  fallbackRedirects: readonly FallbackRedirect[];
  /** `caches.default` (undefined where there is no Cache API). */
  cache?: CacheLike;
}

/** Same rule as next.config.ts / robots.txt: noindex unless the owner approved indexing AND the host is canonical. */
export function noindexFor(env: EdgeEnv, hostname: string): boolean {
  const d = indexingDecision({
    NEXT_PUBLIC_SITE_ENV: env.NEXT_PUBLIC_SITE_ENV,
    NEXT_PUBLIC_SITE_URL: env.NEXT_PUBLIC_SITE_URL,
    CONTENT_SOURCE: env.CONTENT_SOURCE,
    DEPLOY_ENV: env.DEPLOY_ENV,
    SITE_INDEXING_APPROVED: env.SITE_INDEXING_APPROVED,
  });
  return !d.allowed || d.canonicalHost !== hostname.toLowerCase();
}

/** `www.<canonical host>` -> canonical host, same path and query (301, or 308 for non-GET/HEAD); null otherwise. */
export function wwwRedirect(env: Pick<EdgeEnv, 'NEXT_PUBLIC_SITE_URL'>, request: Request): Response | null {
  const canonical = canonicalHostOf(env.NEXT_PUBLIC_SITE_URL);
  const url = new URL(request.url);
  if (!canonical || url.hostname.toLowerCase() !== `www.${canonical}`) return null;
  url.hostname = canonical;
  url.protocol = 'https:';
  url.port = '';
  const status = request.method === 'GET' || request.method === 'HEAD' ? 301 : 308;
  return new Response(null, { status, headers: { Location: url.toString(), 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
}

type CounterRequestCf = { verifiedBotCategory?: string; botManagement?: { verifiedBot?: boolean } };

/**
 * The edge HTML cache's global generation: deploy version + newest revalidateTag() (every CMS
 * change revalidates at least one tag). null without either binding, or when D1 fails: the edge
 * cache then keeps its short, per-colo mode.
 */
export async function globalEdgeGeneration(env: Pick<EdgeEnv, 'NEXT_TAG_CACHE_D1' | 'CF_VERSION_METADATA'>): Promise<string | null> {
  const version = env.CF_VERSION_METADATA?.id;
  if (!version || !env.NEXT_TAG_CACHE_D1) return null;
  try {
    const { results } = await env.NEXT_TAG_CACHE_D1.prepare('SELECT MAX(revalidatedAt) AS m FROM revalidations').all<{ m: number | null }>();
    return `${version}.${results[0]?.m ?? 0}`;
  } catch (error) {
    console.warn('[edge-cache] global generation unavailable', error instanceof Error ? error.message : String(error));
    return null;
  }
}

let store: ReturnType<typeof createRedirectStore> | undefined;

export function createEdgeHandler(options: EdgeOptions) {
  return async function handle(request: Request, env: EdgeEnv, ctx: EdgeContext, next: () => Promise<Response>): Promise<Response> {
    const www = wwwRedirect(env, request);
    if (www) return www;
    const background = (work: Promise<unknown>) => ctx.waitUntil(work);
    if (request.method === 'GET' && new URL(request.url).pathname === ANALYTICS_CONFIG_PATH) {
      return analyticsConfigResponse(env.DB as unknown as SettingsDb | undefined, env.NEXT_PUBLIC_GA4_ID);
    }
    try {
      const media = await serveMediaUpload(request, env.MEDIA, options.cache, background);
      if (media) return media;
    } catch (error) {
      console.warn('[media] edge path failed', error instanceof Error ? error.message : String(error));
    }
    if (env.CONTENT_SOURCE === 'd1' && (request.method === 'GET' || request.method === 'HEAD')) {
      const url = new URL(request.url);
      if (!skipsRedirects(url.pathname)) {
        try {
          store ??= createRedirectStore({ kv: env.NEXT_INC_CACHE_KV, db: env.DB, fallback: options.fallbackRedirects });
          const rule = lookupRedirect(await store.get(background), url.pathname);
          if (rule) {
            const headers = new Headers({ Location: redirectLocation(rule, url), 'Cache-Control': 'public, max-age=60', 'X-Content-Type-Options': 'nosniff' });
            if (noindexFor(env, url.hostname)) headers.set('X-Robots-Tag', NOINDEX_HEADER_VALUE);
            return new Response(null, { status: rule.permanent ? 308 : 307, headers });
          }
        } catch (error) {
          console.warn('[redirects] lookup failed', error instanceof Error ? error.message : String(error));
        }
      }
    }
    const response = await createEdgeCache({ cache: options.cache, background, globalGeneration: () => globalEdgeGeneration(env) }).call(null, request, next);
    if (env.ANALYTICS) {
      try {
        const page = countablePage(request as Request & { cf?: CounterRequestCf }, response, canonicalHostOf(env.NEXT_PUBLIC_SITE_URL));
        if (page) background(countPageView(env.ANALYTICS, page));
      } catch (error) {
        console.warn('[page-counter] skipped', error instanceof Error ? error.message : String(error));
      }
    }
    return response;
  };
}

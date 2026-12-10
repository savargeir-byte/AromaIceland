import { indexingDecision, NOINDEX_HEADER_VALUE } from '../seo-indexing';
import { createEdgeCache, type CacheLike } from './html-cache';
import { createRedirectStore, lookupRedirect, redirectLocation, skipsRedirects, type D1Reader, type FallbackRedirect, type KvReadWrite } from './redirects';

/**
 * What the Worker entry (cloudflare/worker.ts) adds in front of the OpenNext handler:
 *   1. D1 redirects (CONTENT_SOURCE=d1 only), see ./redirects.ts;
 *   2. the edge HTML cache on a custom domain, see ./html-cache.ts.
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

let store: ReturnType<typeof createRedirectStore> | undefined;

export function createEdgeHandler(options: EdgeOptions) {
  return async function handle(request: Request, env: EdgeEnv, ctx: EdgeContext, next: () => Promise<Response>): Promise<Response> {
    const background = (work: Promise<unknown>) => ctx.waitUntil(work);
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
    return createEdgeCache({ cache: options.cache, background }).call(null, request, next);
  };
}

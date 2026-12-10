/**
 * Search-engine indexability: the ONE rule behind the robots meta tag, the
 * X-Robots-Tag header, robots.txt and the sitemap (see docs/SEO.md).
 *
 * Dependency-free on purpose (no `@/` imports, no zod): next.config.ts loads it
 * at build time through a plain relative import, and src/lib/env.ts, robots.ts
 * and the metadata helpers use the same functions at run time.
 *
 * A deployment may be indexed only when ALL of these hold:
 *  1. NEXT_PUBLIC_SITE_ENV=production
 *  2. Real CMS content: CONTENT_SOURCE=sanity with a Sanity project id, or CONTENT_SOURCE=d1
 *     (the Cloudflare D1 content database). Demonstration content is never indexed.
 *  3. The host's deployment environment is not `preview` / `development`: VERCEL_ENV on
 *     Vercel, DEPLOY_ENV anywhere else (Cloudflare sets it in wrangler.jsonc). A preview
 *     stays noindex even if someone copies NEXT_PUBLIC_SITE_ENV=production onto it.
 *  4. NEXT_PUBLIC_SITE_URL is an https URL on a real domain (not localhost, an IP address
 *     or a platform preview host such as *.vercel.app / *.workers.dev)
 *  5. SITE_INDEXING_APPROVED=true: the owner's explicit launch switch (server-only)
 *
 * On top of that, every REQUEST whose Host is not the canonical host is noindex
 * (e.g. the production deployment reached through aroma-iceland.vercel.app).
 */

export const NOINDEX_HEADER_VALUE = 'noindex, nofollow, noarchive';

/** Hosting-platform hostnames that are never the public, canonical site. */
const PLATFORM_HOST_SUFFIXES = ['.vercel.app', '.vercel.dev', '.now.sh', '.workers.dev', '.pages.dev', '.netlify.app'];

export interface IndexingEnv {
  NEXT_PUBLIC_SITE_ENV?: string;
  NEXT_PUBLIC_SITE_URL?: string;
  NEXT_PUBLIC_SANITY_PROJECT_ID?: string;
  CONTENT_SOURCE?: string;
  VERCEL_ENV?: string;
  /** Host-neutral deployment environment (production | preview | development). */
  DEPLOY_ENV?: string;
  SITE_INDEXING_APPROVED?: string;
  /** Accept process.env directly (other variables are ignored). */
  [key: string]: string | undefined;
}

export type IndexingBlocker = 'site-env' | 'content-source' | 'sanity-project' | 'deploy-env' | 'site-url' | 'owner-approval';

export interface IndexingDecision {
  /** True only when every condition holds. Request-level host checks still apply. */
  allowed: boolean;
  /** Every condition that is NOT met (empty when allowed). */
  blockers: IndexingBlocker[];
  /** Lower-case hostname of NEXT_PUBLIC_SITE_URL when it qualifies as a public domain. */
  canonicalHost: string | null;
}

const isIpAddress = (host: string) => /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');

/** The hostname of the site URL when it can be a public production origin, otherwise null. */
export function canonicalHostOf(siteUrl: string | undefined): string | null {
  if (!siteUrl) return null;
  let url: URL;
  try {
    url = new URL(siteUrl);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:') return null;
  if (!host.includes('.') || host === 'localhost' || host.endsWith('.localhost') || isIpAddress(host)) return null;
  if (PLATFORM_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) return null;
  return host;
}

export function indexingDecision(env: IndexingEnv): IndexingDecision {
  const blockers: IndexingBlocker[] = [];
  const canonicalHost = canonicalHostOf(env.NEXT_PUBLIC_SITE_URL);
  if (env.NEXT_PUBLIC_SITE_ENV !== 'production') blockers.push('site-env');
  if (env.CONTENT_SOURCE !== 'sanity' && env.CONTENT_SOURCE !== 'd1') blockers.push('content-source');
  if (env.CONTENT_SOURCE !== 'd1' && !env.NEXT_PUBLIC_SANITY_PROJECT_ID) blockers.push('sanity-project');
  if ([env.VERCEL_ENV, env.DEPLOY_ENV].some((e) => e === 'preview' || e === 'development')) blockers.push('deploy-env');
  if (!canonicalHost) blockers.push('site-url');
  if (env.SITE_INDEXING_APPROVED?.trim().toLowerCase() !== 'true') blockers.push('owner-approval');
  return { allowed: blockers.length === 0, blockers, canonicalHost };
}

/** True when a request's Host header (port ignored) is exactly the canonical host. */
export function isCanonicalRequestHost(requestHost: string | null | undefined, canonicalHost: string | null): boolean {
  if (!requestHost || !canonicalHost) return false;
  return (requestHost.split(':', 1)[0] ?? '').trim().toLowerCase() === canonicalHost;
}

/** Final per-request answer: the deployment is indexable AND the request came in on the canonical host. */
export function requestIndexable(decision: IndexingDecision, requestHost: string | null | undefined): boolean {
  return decision.allowed && isCanonicalRequestHost(requestHost, decision.canonicalHost);
}

/**
 * Value for a next.config.ts `has`/`missing` host matcher. Next.js anchors it as
 * `^value$` and compares it with the lower-case hostname, so dots must be escaped.
 */
export function hostMatcherValue(host: string): string {
  return host.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

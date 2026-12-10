import { z } from 'zod';
import { indexingDecision, type IndexingDecision } from './seo-indexing';

/**
 * Environment validation.
 *
 * Every variable is optional so the site always runs locally with demonstration
 * content. Invalid values (e.g. a malformed URL) fail fast at startup.
 *
 * Server-only secrets (SANITY_API_READ_TOKEN, SANITY_REVALIDATE_SECRET) are read
 * through `serverEnv()` which must never be imported into client components.
 */

const siteEnvSchema = z.enum(['development', 'preview', 'production']);

const publicSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url().default('http://localhost:3417'),
  NEXT_PUBLIC_SITE_ENV: siteEnvSchema.default('development'),
  NEXT_PUBLIC_SANITY_PROJECT_ID: z
    .string()
    .regex(/^[a-z0-9-]*$/, 'Sanity project id may only contain a-z, 0-9 and dashes')
    .default(''),
  NEXT_PUBLIC_SANITY_DATASET: z
    .string()
    .regex(/^[a-z0-9_-]+$/)
    .default('production'),
  NEXT_PUBLIC_SANITY_API_VERSION: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .default('2025-10-01'),
  NEXT_PUBLIC_ANALYTICS_PROVIDER: z.enum(['', 'plausible', 'vercel']).default(''),
  NEXT_PUBLIC_PLAUSIBLE_DOMAIN: z.string().default(''),
  /** GA4 measurement id (G-XXXXXXXXXX). Unset = analytics fully off and no consent banner. Owner-supplied only. */
  NEXT_PUBLIC_GA4_ID: z.string().default(''),
});

const serverSchema = z.object({
  /** `d1`: the Cloudflare D1 content database (Worker `aromaiceland-web` only, src/lib/content/d1-provider.ts). */
  CONTENT_SOURCE: z.enum(['local', 'sanity', 'd1']).default('local'),
  SANITY_API_READ_TOKEN: z.string().default(''),
  SANITY_API_WRITE_TOKEN: z.string().default(''),
  SANITY_REVALIDATE_SECRET: z.string().default(''),
  APPROVAL_SIGNING_SECRET: z.string().default(''),
  /** D1 deployment: HMAC secret shared with the CMS for POST /api/cms/revalidate (Worker secret). */
  CMS_REVALIDATE_SECRET: z.string().default(''),
  /** D1 deployment: HMAC secret shared with the CMS for draft-preview tokens (Worker secret). */
  PREVIEW_SECRET: z.string().default(''),
  /** Set by Vercel: production | preview | development. Previews are never indexable. */
  VERCEL_ENV: z.string().default(''),
  /** Host-neutral equivalent of VERCEL_ENV (set in wrangler.jsonc on Cloudflare). */
  DEPLOY_ENV: z.string().default(''),
  /** Owner's explicit launch switch for search-engine indexing ("true"). Not set anywhere until launch. */
  SITE_INDEXING_APPROVED: z.string().default(''),
  /** Google Search Console HTML-tag verification token (optional; see docs/SEO.md). */
  GOOGLE_SITE_VERIFICATION: z.string().default(''),
});

const emptyToUndefined = (v: string | undefined) => (v === '' ? undefined : v);

export type PublicEnv = z.infer<typeof publicSchema>;
export type ServerEnv = z.infer<typeof serverSchema>;

export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  // NEXT_PUBLIC_* must be referenced literally so Next.js can inline them in client bundles.
  return publicSchema.parse({
    NEXT_PUBLIC_SITE_URL: emptyToUndefined(source.NEXT_PUBLIC_SITE_URL),
    NEXT_PUBLIC_SITE_ENV: emptyToUndefined(source.NEXT_PUBLIC_SITE_ENV),
    NEXT_PUBLIC_SANITY_PROJECT_ID: source.NEXT_PUBLIC_SANITY_PROJECT_ID ?? '',
    NEXT_PUBLIC_SANITY_DATASET: emptyToUndefined(source.NEXT_PUBLIC_SANITY_DATASET),
    NEXT_PUBLIC_SANITY_API_VERSION: emptyToUndefined(source.NEXT_PUBLIC_SANITY_API_VERSION),
    NEXT_PUBLIC_ANALYTICS_PROVIDER: source.NEXT_PUBLIC_ANALYTICS_PROVIDER ?? '',
    NEXT_PUBLIC_PLAUSIBLE_DOMAIN: source.NEXT_PUBLIC_PLAUSIBLE_DOMAIN ?? '',
    NEXT_PUBLIC_GA4_ID: source.NEXT_PUBLIC_GA4_ID ?? '',
  });
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  return serverSchema.parse({
    CONTENT_SOURCE: emptyToUndefined(source.CONTENT_SOURCE),
    SANITY_API_READ_TOKEN: source.SANITY_API_READ_TOKEN ?? '',
    SANITY_API_WRITE_TOKEN: source.SANITY_API_WRITE_TOKEN ?? '',
    SANITY_REVALIDATE_SECRET: source.SANITY_REVALIDATE_SECRET ?? '',
    APPROVAL_SIGNING_SECRET: source.APPROVAL_SIGNING_SECRET ?? '',
    CMS_REVALIDATE_SECRET: source.CMS_REVALIDATE_SECRET ?? '',
    PREVIEW_SECRET: source.PREVIEW_SECRET ?? '',
    VERCEL_ENV: source.VERCEL_ENV ?? '',
    DEPLOY_ENV: source.DEPLOY_ENV ?? '',
    SITE_INDEXING_APPROVED: source.SITE_INDEXING_APPROVED ?? '',
    GOOGLE_SITE_VERIFICATION: source.GOOGLE_SITE_VERIFICATION ?? '',
  });
}

/**
 * Production with Sanity content must be fully configured; otherwise fail the
 * build instead of serving unverified content:
 *  - SANITY_API_READ_TOKEN: the dataset is PRIVATE, so unapproved records are
 *    never readable through the public Sanity API.
 *  - APPROVAL_SIGNING_SECRET (≥ 32 chars): server-side approval verification.
 *  - SANITY_REVALIDATE_SECRET: authenticated webhook revalidation.
 * Returns the list of problems (empty when OK).
 */
export function productionContentProblems(server: ServerEnv, pub: PublicEnv): string[] {
  if (pub.NEXT_PUBLIC_SITE_ENV !== 'production' || server.CONTENT_SOURCE !== 'sanity') return [];
  const problems: string[] = [];
  if (!pub.NEXT_PUBLIC_SANITY_PROJECT_ID) problems.push('NEXT_PUBLIC_SANITY_PROJECT_ID is required');
  if (server.APPROVAL_SIGNING_SECRET.length < 32) problems.push('APPROVAL_SIGNING_SECRET must be at least 32 characters');
  if (server.SANITY_REVALIDATE_SECRET.length < 16) problems.push('SANITY_REVALIDATE_SECRET must be at least 16 characters');
  return problems;
}

export const publicEnv: PublicEnv = parsePublicEnv({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_SITE_ENV: process.env.NEXT_PUBLIC_SITE_ENV,
  NEXT_PUBLIC_SANITY_PROJECT_ID: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID,
  NEXT_PUBLIC_SANITY_DATASET: process.env.NEXT_PUBLIC_SANITY_DATASET,
  NEXT_PUBLIC_SANITY_API_VERSION: process.env.NEXT_PUBLIC_SANITY_API_VERSION,
  NEXT_PUBLIC_ANALYTICS_PROVIDER: process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER,
  NEXT_PUBLIC_PLAUSIBLE_DOMAIN: process.env.NEXT_PUBLIC_PLAUSIBLE_DOMAIN,
  NEXT_PUBLIC_GA4_ID: process.env.NEXT_PUBLIC_GA4_ID,
});

/** Server-only. Do not call from client components. */
export function serverEnv(): ServerEnv {
  if (typeof window !== 'undefined') {
    throw new Error('serverEnv() must not be called in the browser');
  }
  return parseServerEnv(process.env);
}

export const siteUrl = publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
export const isProduction = publicEnv.NEXT_PUBLIC_SITE_ENV === 'production';
export const isSanityConfigured = publicEnv.NEXT_PUBLIC_SANITY_PROJECT_ID.length > 0;

/**
 * Search engines may index the site only on an owner-approved production
 * deployment that serves real CMS content on its canonical domain. The rule
 * itself lives in src/lib/seo-indexing.ts (shared with next.config.ts).
 */
export function indexingAllowed(a: {
  siteEnv: string;
  contentSource: string;
  sanityProjectId: string;
  vercelEnv: string;
  deployEnv?: string;
  siteUrl: string;
  ownerApproved: string;
}): boolean {
  return indexingDecision({
    NEXT_PUBLIC_SITE_ENV: a.siteEnv,
    CONTENT_SOURCE: a.contentSource,
    NEXT_PUBLIC_SANITY_PROJECT_ID: a.sanityProjectId,
    VERCEL_ENV: a.vercelEnv,
    DEPLOY_ENV: a.deployEnv,
    NEXT_PUBLIC_SITE_URL: a.siteUrl,
    SITE_INDEXING_APPROVED: a.ownerApproved,
  }).allowed;
}

/** Server-only. The deployment-level indexing decision for this process (see seo-indexing.ts). */
export function currentIndexing(): IndexingDecision {
  const server = serverEnv();
  return indexingDecision({
    NEXT_PUBLIC_SITE_ENV: publicEnv.NEXT_PUBLIC_SITE_ENV,
    NEXT_PUBLIC_SITE_URL: publicEnv.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SANITY_PROJECT_ID: publicEnv.NEXT_PUBLIC_SANITY_PROJECT_ID,
    CONTENT_SOURCE: server.CONTENT_SOURCE,
    VERCEL_ENV: server.VERCEL_ENV,
    DEPLOY_ENV: server.DEPLOY_ENV,
    SITE_INDEXING_APPROVED: server.SITE_INDEXING_APPROVED,
  });
}

/** Server-only convenience wrapper: may this deployment be indexed at all? */
export function isIndexable(): boolean {
  return currentIndexing().allowed;
}

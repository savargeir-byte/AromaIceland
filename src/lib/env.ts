import { z } from 'zod';

/**
 * Environment validation.
 *
 * Every variable is optional so the site always runs locally with demonstration
 * content. Invalid values (e.g. a malformed URL) fail fast at startup.
 *
 * Public (NEXT_PUBLIC_*) settings only: this module may end up in browser bundles. Server
 * configuration and secret names live in ./env.server (`server-only`), so none of them ships to
 * the browser.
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

export const emptyToUndefined = (v: string | undefined) => (v === '' ? undefined : v);

export type PublicEnv = z.infer<typeof publicSchema>;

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

export const siteUrl = publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
export const isProduction = publicEnv.NEXT_PUBLIC_SITE_ENV === 'production';
export const isSanityConfigured = publicEnv.NEXT_PUBLIC_SANITY_PROJECT_ID.length > 0;

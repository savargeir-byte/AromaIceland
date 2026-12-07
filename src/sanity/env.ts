/**
 * Public Sanity configuration (safe for the browser and the Studio bundle).
 * Values come from the validated `publicEnv` in src/lib/env.ts.
 *
 * Secrets (SANITY_API_READ_TOKEN, SANITY_REVALIDATE_SECRET) are NOT exported
 * here – read them only through `serverEnv()` in server code.
 */
import { publicEnv } from '../lib/env';

export const projectId = publicEnv.NEXT_PUBLIC_SANITY_PROJECT_ID;
export const dataset = publicEnv.NEXT_PUBLIC_SANITY_DATASET;
export const apiVersion = publicEnv.NEXT_PUBLIC_SANITY_API_VERSION;

/** True when a Sanity project id has been configured. */
export const isSanityProjectConfigured = projectId.length > 0;

/**
 * Placeholder used ONLY inside the Studio config object so that importing
 * `sanity.config.ts` never crashes when no project exists yet. The Studio page
 * itself renders a setup notice instead of the Studio in that case.
 */
export const PLACEHOLDER_PROJECT_ID = 'not-configured';

export const studioBasePath = '/studio';

/**
 * Guard for the END-TO-END TEST fixture catalog (see ./e2e-fixtures.ts).
 *
 * The fixture catalog replaces the product and category data with invented,
 * neutral test records so acceptance tests can cover states the real catalog
 * does not have (sold out, scheduled / ended sales, hidden and archived
 * categories, drafts). It must NEVER be served to visitors, so it is enabled
 * only when ALL of the following hold:
 *
 *  - `E2E_FIXTURES=1` is set (server-only variable, never NEXT_PUBLIC_),
 *  - the process is not on a host: Vercel (`VERCEL`, `VERCEL_ENV`) or Cloudflare
 *    (`DEPLOY_ENV` from wrangler.jsonc, `WORKERS_CI` in Workers Builds) are unset,
 *  - the site is not configured as the production site (`NEXT_PUBLIC_SITE_ENV`),
 *  - `NODE_ENV` is not `production`, or `CI_E2E=1` explicitly marks a local
 *    production build made for the end-to-end tests.
 *
 * Pure and dependency-free so it can be unit-tested and imported cheaply.
 */
export function e2eFixturesEnabled(env: Readonly<Record<string, string | undefined>> = process.env): boolean {
  if (env.VERCEL || env.VERCEL_ENV || env.DEPLOY_ENV || env.WORKERS_CI) return false;
  if (env.NEXT_PUBLIC_SITE_ENV === 'production') return false;
  if (env.E2E_FIXTURES !== '1') return false;
  return env.NODE_ENV !== 'production' || env.CI_E2E === '1';
}

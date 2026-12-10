/**
 * Refuses to deploy a Cloudflare Worker bundle that carries server secrets.
 *
 * `opennextjs-cloudflare build` copies the values of local .env files (e.g. .env.local
 * on a developer machine) into .open-next/cloudflare/next-env.mjs, which is bundled into
 * the Worker. Secrets belong in `wrangler secret` only, so any non-empty server-only
 * value there stops cf:deploy / cf:upload. Prints variable NAMES only, never values.
 *
 * Usage: node scripts/cf-check-bundle.mjs [--env baseline]
 *   default         checks against the top level of wrangler.jsonc (Worker `aromaiceland-web`, D1 site)
 *   --env baseline  checks against the Sanity-backed baseline Worker `aroma-iceland`
 * Always refuses a binding to the private orders database (DECISIONS D-005).
 */
import { existsSync, readFileSync } from 'node:fs';
import { readWranglerConfig, wranglerTarget } from './lib/wrangler-config.mjs';

/** Non-secret, non-public settings that may be baked in. */
const ALLOWED = new Set(['CONTENT_SOURCE', 'DEPLOY_ENV']);
/** The private orders database: only the CMS Worker may bind it. */
const ORDERS_DB = { name: 'aromaiceland-orders', id: '66f85c8b-edf5-4194-b7a2-acd246f5b9dd' };

const envArg = process.argv.indexOf('--env');
const wranglerEnv = envArg > -1 ? (process.argv[envArg + 1] ?? '') : '';

const target = wranglerTarget(readWranglerConfig(), wranglerEnv);
if (!target) {
  console.error(`cf-check-bundle: wrangler.jsonc has no environment "${wranglerEnv}".`);
  process.exit(1);
}

const source = readFileSync('.open-next/cloudflare/next-env.mjs', 'utf8');
const offending = new Set();
for (const match of source.matchAll(/export const \w+ = (\{.*?\});/gs)) {
  for (const [name, value] of Object.entries(JSON.parse(match[1]))) {
    if (value && !name.startsWith('NEXT_PUBLIC_') && !ALLOWED.has(name)) offending.add(name);
  }
}

// Pages prerendered with one content source and re-rendered in the Worker with another
// show different catalogs (e.g. an empty product list), so build and runtime must agree.
// scripts/cf-build.mjs records the build's own values in .next/cf-build-env.json.
const marker = existsSync('.next/cf-build-env.json') ? JSON.parse(readFileSync('.next/cf-build-env.json', 'utf8')) : null;
const builtSource = source.match(/"CONTENT_SOURCE":"(\w*)"/)?.[1] || marker?.CONTENT_SOURCE || 'local';
const runtimeSource = target.vars?.CONTENT_SOURCE || 'local';
if (builtSource !== runtimeSource) {
  console.error(
    `cf-check-bundle: built with CONTENT_SOURCE=${builtSource} but wrangler.jsonc${wranglerEnv ? ` (env ${wranglerEnv})` : ''} sets ${runtimeSource}; use the same value for both.`,
  );
  process.exit(1);
}
if (marker && (marker.wranglerEnv ?? '') !== wranglerEnv) {
  console.error(`cf-check-bundle: the bundle was built for wrangler env "${marker.wranglerEnv}" but is checked for "${wranglerEnv}".`);
  process.exit(1);
}
{
  const text = JSON.stringify(target);
  if (text.includes(ORDERS_DB.id) || text.includes(ORDERS_DB.name)) {
    console.error('cf-check-bundle: this Worker would bind the private orders database; only the CMS Worker may (DECISIONS D-005).');
    process.exit(1);
  }
}
if (offending.size > 0) {
  console.error(
    `cf-check-bundle: the Worker bundle contains server values from a local .env file: ${[...offending].join(', ')}.\n` +
      'Build without .env.local (e.g. a clean checkout or Workers Builds) and set secrets with `wrangler secret bulk`.',
  );
  process.exit(1);
}
console.log(`cf-check-bundle: no server secrets in the Worker bundle (${target.name}, CONTENT_SOURCE=${runtimeSource})`);

/**
 * Refuses to deploy a Cloudflare Worker bundle that carries server secrets.
 *
 * `opennextjs-cloudflare build` copies the values of local .env files (e.g. .env.local
 * on a developer machine) into .open-next/cloudflare/next-env.mjs, which is bundled into
 * the Worker. Secrets belong in `wrangler secret` only, so any non-empty server-only
 * value there stops cf:deploy / cf:upload. Prints variable NAMES only, never values.
 */
import { readFileSync } from 'node:fs';

/** Non-secret, non-public settings that may be baked in. */
const ALLOWED = new Set(['CONTENT_SOURCE', 'DEPLOY_ENV']);

const source = readFileSync('.open-next/cloudflare/next-env.mjs', 'utf8');
const offending = new Set();
for (const match of source.matchAll(/export const \w+ = (\{.*?\});/gs)) {
  for (const [name, value] of Object.entries(JSON.parse(match[1]))) {
    if (value && !name.startsWith('NEXT_PUBLIC_') && !ALLOWED.has(name)) offending.add(name);
  }
}
// Pages prerendered with one content source and re-rendered in the Worker with another
// show different catalogs (e.g. an empty product list), so build and runtime must agree.
const builtSource = source.match(/"CONTENT_SOURCE":"(\w*)"/)?.[1] || 'local';
const runtimeSource = readFileSync('wrangler.jsonc', 'utf8').match(/"CONTENT_SOURCE":\s*"(\w*)"/)?.[1] || 'local';
if (builtSource !== runtimeSource) {
  console.error(`cf-check-bundle: built with CONTENT_SOURCE=${builtSource} but wrangler.jsonc sets ${runtimeSource}; use the same value for both.`);
  process.exit(1);
}
if (offending.size > 0) {
  console.error(
    `cf-check-bundle: the Worker bundle contains server values from a local .env file: ${[...offending].join(', ')}.\n` +
      'Build without .env.local (e.g. a clean checkout or Workers Builds) and set secrets with `wrangler secret bulk`.',
  );
  process.exit(1);
}
console.log('cf-check-bundle: no server secrets in the Worker bundle');

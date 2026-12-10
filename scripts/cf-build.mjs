/**
 * `next build` for Cloudflare Workers (open-next.config.ts `buildCommand`). Cross-platform:
 * builds the local photo variants, then runs next build with IMAGE_LOADER=cdn so
 * next/image uses src/lib/image-loader.ts instead of the Vercel/Node optimiser.
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, writeFileSync } from 'node:fs';
import { readWranglerConfig, wranglerTarget } from './lib/wrangler-config.mjs';

// OpenNext copies local .env values into the Worker bundle: never build a Worker next to one.
const envFiles = readdirSync('.').filter((f) => /^\.env(\..+)?$/.test(f) && f !== '.env.example');
if (envFiles.length > 0) {
  console.error(`cf-build: refusing to build a Worker with ${envFiles.join(', ')} in this checkout (use a clean checkout).`);
  process.exit(1);
}

/**
 * Target Worker: the top level of wrangler.jsonc (`aromaiceland-web`) unless
 * NEXT_DEV_WRANGLER_ENV names an environment (e.g. `baseline`). The same variable tells
 * OpenNext's getCloudflareContext which bindings static generation reads.
 */
const wranglerEnv = process.env.NEXT_DEV_WRANGLER_ENV || '';
const target = wranglerTarget(readWranglerConfig(), wranglerEnv);
if (!target) {
  console.error(`cf-build: wrangler.jsonc has no environment "${wranglerEnv}"`);
  process.exit(1);
}
/**
 * Build variables default to the Worker's own `vars` (public values only), so pages are
 * prerendered with the content source, site URL and environment the Worker runs with.
 * A variable set explicitly in the build environment (e.g. Workers Builds) wins.
 */
const buildEnv = { ...process.env };
for (const [name, value] of Object.entries(target.vars ?? {})) {
  if (buildEnv[name] === undefined || buildEnv[name] === '') buildEnv[name] = String(value);
}
if (buildEnv.CONTENT_SOURCE !== (target.vars?.CONTENT_SOURCE ?? 'local')) {
  console.error(`cf-build: CONTENT_SOURCE=${buildEnv.CONTENT_SOURCE} differs from ${target.name}'s wrangler vars; refusing to build.`);
  process.exit(1);
}
/**
 * Static generation applies the same approval gate as the Worker. Without the signing secret every
 * CMS-signed (d1-v1) record fails closed, so those product pages are never prerendered (cold renders
 * past the Workers Free CPU limit after each deploy) and listings ship with only the repository
 * products. Read from the process environment only (never a .env file); not inlined into the bundle.
 */
if (buildEnv.CONTENT_SOURCE === 'd1' && !(buildEnv.APPROVAL_SIGNING_SECRET ?? '').trim()) {
  console.error('cf-build: CONTENT_SOURCE=d1 needs APPROVAL_SIGNING_SECRET in the build environment; refusing to prerender an incomplete catalog.');
  process.exit(1);
}

const run = (args, env = process.env) => {
  const result = spawnSync(process.execPath, args, { stdio: 'inherit', env });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

run(['scripts/image-variants.mjs']);
// Cache rules for files Workers serves straight from static assets (pages and their security
// headers come from the Worker/next.config.ts). Generated here so Vercel never sees it.
writeFileSync(
  'public/_headers',
  [
    '/_next/static/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '/_img/*',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '/media/*',
    '  Cache-Control: public, max-age=86400, stale-while-revalidate=604800',
    '/icon.svg',
    '  Cache-Control: public, max-age=86400',
    '/og/*',
    '  Cache-Control: public, max-age=86400',
    '/*',
    '  X-Content-Type-Options: nosniff',
    '',
  ].join('\n'),
);
console.log(`cf-build: building ${target.name} (CONTENT_SOURCE=${buildEnv.CONTENT_SOURCE}, site ${buildEnv.NEXT_PUBLIC_SITE_URL})`);
run(['node_modules/next/dist/bin/next', 'build'], { ...buildEnv, IMAGE_LOADER: 'cdn' });
// Record what this build was made for, so scripts/cf-check-bundle.mjs can refuse a deploy whose
// runtime content source (wrangler.jsonc vars) differs from the one the pages were prerendered with.
writeFileSync(
  '.next/cf-build-env.json',
  JSON.stringify({ CONTENT_SOURCE: buildEnv.CONTENT_SOURCE || 'local', wranglerEnv, worker: target.name }),
);

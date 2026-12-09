/**
 * `next build` for Cloudflare Workers (open-next.config.ts `buildCommand`). Cross-platform:
 * builds the local photo variants, then runs next build with IMAGE_LOADER=cdn so
 * next/image uses src/lib/image-loader.ts instead of the Vercel/Node optimiser.
 */
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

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
    '/og/*',
    '  Cache-Control: public, max-age=86400',
    '/*',
    '  X-Content-Type-Options: nosniff',
    '',
  ].join('\n'),
);
run(['node_modules/next/dist/bin/next', 'build'], { ...process.env, IMAGE_LOADER: 'cdn' });

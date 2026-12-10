/**
 * Build / deploy the Sanity-backed baseline Worker `aroma-iceland` (wrangler.jsonc env `baseline`).
 * The default config (top level) is the D1 website `aromaiceland-web`: `npm run cf:deploy`.
 *
 *   node scripts/cf-baseline.mjs build | deploy | upload
 *
 * Cross-platform wrapper that sets NEXT_DEV_WRANGLER_ENV=baseline for the Next build
 * (scripts/cf-build.mjs reads the env's vars) and passes `--env baseline` to OpenNext.
 */
import { spawnSync } from 'node:child_process';

const command = process.argv[2] ?? 'build';
const env = { ...process.env, NEXT_DEV_WRANGLER_ENV: 'baseline' };
const run = (args) => {
  const result = spawnSync(args.join(' '), { stdio: 'inherit', env, shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
};

if (!['build', 'deploy', 'upload'].includes(command)) {
  console.error(`cf-baseline: unknown command "${command}" (build | deploy | upload)`);
  process.exit(1);
}
run(['npx', 'opennextjs-cloudflare', 'build', '--env', 'baseline']);
if (command !== 'build') {
  run(['node', 'scripts/cf-check-bundle.mjs', '--env', 'baseline']);
  if (command === 'deploy') run(['node', 'scripts/cf-populate-d1-cache.mjs', '--env', 'baseline']);
  run(['npx', 'opennextjs-cloudflare', command, '--env', 'baseline']);
  if (command === 'deploy') run(['node', 'scripts/cf-populate-d1-cache.mjs', '--env', 'baseline', '--prune-only']);
}

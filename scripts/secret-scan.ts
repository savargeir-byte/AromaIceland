/**
 * Offline secret scan of every git-tracked (and staged) file.
 *
 *   npm run audit:secrets
 *
 * Fails (exit 1) when a file that looks like a credential is tracked, or when
 * file contents match a known token/key pattern. Lines may opt out with the
 * marker `secret-scan:allow` (used only for test fixtures with fake values).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';

const FORBIDDEN_FILES = [/(^|\/)\.env(\.(?!example$)[^/]+)?$/, /\.pem$/, /\.p12$/, /\.key$/, /(^|\/)id_(rsa|ed25519)$/, /credentials\.json$/];

const PATTERNS: { name: string; re: RegExp }[] = [
  { name: 'private key block', re: /-----BEGIN (RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { name: 'Sanity API token', re: /\bsk[A-Za-z0-9]{60,}\b/ },
  { name: 'Vercel token', re: /\bvercel_[A-Za-z0-9]{20,}\b/i },
  { name: 'GitHub token', re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/ },
  { name: 'AWS access key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'Slack token', re: /\bxox[abpors]-[A-Za-z0-9-]{10,}\b/ },
  { name: 'Stripe key', re: /\b(sk|rk)_live_[A-Za-z0-9]{16,}\b/ },
  { name: 'JWT', re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
  {
    name: 'assigned secret value',
    re: /\b(SANITY_API_(READ|WRITE)_TOKEN|SANITY_REVALIDATE_SECRET|APPROVAL_SIGNING_SECRET|VERCEL_TOKEN)\s*[=:]\s*['"]?[A-Za-z0-9_\-+/]{16,}/,
  },
];

const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|pdf|zip|gz)$/i;

function trackedFiles(): string[] {
  const out = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { encoding: 'utf8' });
  return out.split('\0').filter(Boolean);
}

const findings: string[] = [];
for (const file of trackedFiles()) {
  if (FORBIDDEN_FILES.some((re) => re.test(file))) findings.push(`${file}: credential-like file must not be committed`);
  if (BINARY.test(file) || file.startsWith('node_modules/')) continue;
  let text: string;
  try {
    if (statSync(file).size > 2_000_000) continue;
    text = readFileSync(file, 'utf8');
  } catch {
    continue; // deleted in working tree
  }
  text.split(/\r?\n/).forEach((line, i) => {
    if (line.includes('secret-scan:allow')) return;
    for (const p of PATTERNS) if (p.re.test(line)) findings.push(`${file}:${i + 1}: possible ${p.name}`);
  });
}

if (findings.length) {
  console.error(`Secret scan FAILED (${findings.length}):\n` + findings.map((f) => `  - ${f}`).join('\n'));
  process.exit(1);
}
console.log('Secret scan passed: no credential files or token patterns in tracked/unignored files.');

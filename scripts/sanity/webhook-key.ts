/**
 * Webhook signing key derived from APPROVAL_SIGNING_SECRET (see webhookSecrets in
 * src/lib/revalidate.ts). Never prints a secret.
 *
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/webhook-key.ts --check [--base URL]
 *     Sends a signed no-op webhook with each local candidate and prints only the HTTP status.
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/webhook-key.ts --apply --hook <id>
 *     Sets the Sanity webhook's secret to the derived key (needs SANITY_API_WRITE_TOKEN).
 */
import { createHmac } from 'node:crypto';
import { encodeSignatureHeader, SIGNATURE_HEADER_NAME } from '@sanity/webhook';
import { DERIVED_WEBHOOK_KEY_LABEL, normalizeSecret } from '../../src/lib/revalidate';

const args = process.argv.slice(2);
const arg = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const BASE = arg('--base') ?? 'https://aroma-iceland.vercel.app';
const PROJECT = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ?? '';

function derivedKey(): string {
  const approval = normalizeSecret(process.env.APPROVAL_SIGNING_SECRET ?? '');
  if (approval.length < 32) throw new Error('APPROVAL_SIGNING_SECRET is missing or shorter than 32 characters');
  return createHmac('sha256', approval).update(DERIVED_WEBHOOK_KEY_LABEL).digest('base64url');
}

async function check() {
  const candidates: [string, string][] = [['derived', derivedKey()]];
  const rev = normalizeSecret(process.env.SANITY_REVALIDATE_SECRET ?? '');
  if (rev) candidates.unshift(['SANITY_REVALIDATE_SECRET', rev]);
  for (const [name, secret] of candidates) {
    const body = JSON.stringify({ _type: 'faqItem', _id: 'webhook-secret-check' });
    const signature = await encodeSignatureHeader(body, Date.now(), secret);
    const res = await fetch(`${BASE}/api/revalidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [SIGNATURE_HEADER_NAME]: signature },
      body,
    });
    console.log(`${name}: HTTP ${res.status}`);
  }
}

async function apply(hook: string) {
  const token = process.env.SANITY_API_WRITE_TOKEN;
  if (!PROJECT || !token) throw new Error('NEXT_PUBLIC_SANITY_PROJECT_ID and SANITY_API_WRITE_TOKEN are required');
  const res = await fetch(`https://api.sanity.io/v2021-10-04/hooks/projects/${PROJECT}/${hook}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: derivedKey() }),
  });
  console.log(`PATCH webhook ${hook}: HTTP ${res.status}`);
  if (!res.ok) process.exit(1);
}

const hook = arg('--hook');
(args.includes('--apply') && hook ? apply(hook) : check()).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

/**
 * Checks which revalidation secret the deployment accepts, without printing it:
 * sends a signed no-op webhook (`_type: "faqItem"`) for each candidate secret
 * given as environment variables CANDIDATE_<NAME>. A 200 means the deployment's
 * SANITY_REVALIDATE_SECRET equals that candidate; 401 means it does not.
 *
 *   CANDIDATE_LOCAL=… CANDIDATE_VERCELFILE=… node --use-system-ca --import tsx scripts/sanity/webhook-check.ts [--base URL]
 */
import { encodeSignatureHeader, SIGNATURE_HEADER_NAME } from '@sanity/webhook';

const args = process.argv.slice(2);
const BASE = args.includes('--base') ? args[args.indexOf('--base') + 1]! : 'https://aroma-iceland.vercel.app';

async function main() {
  const candidates = Object.entries(process.env).filter(([k, v]) => k.startsWith('CANDIDATE_') && v);
  for (const [name, secret] of candidates) {
    const body = JSON.stringify({ _type: 'faqItem', _id: 'webhook-secret-check' });
    const signature = await encodeSignatureHeader(body, Date.now(), secret!.trim());
    const res = await fetch(`${BASE}/api/revalidate`, { method: 'POST', headers: { 'Content-Type': 'application/json', [SIGNATURE_HEADER_NAME]: signature }, body });
    console.log(`${name.replace('CANDIDATE_', '')}: HTTP ${res.status} ${res.status === 200 ? '(deployment secret matches)' : res.status === 401 ? '(does not match)' : ''}`);
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

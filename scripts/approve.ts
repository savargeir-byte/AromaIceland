/**
 * Approve or revoke a product / legal page from the command line (fallback for
 * the Studio action). The server still verifies that YOUR token belongs to a
 * project administrator and signs the approval itself.
 *
 *   SANITY_AUTH_TOKEN=<your personal token> npx tsx scripts/approve.ts <documentId> [approve|revoke] [--site https://www.example.is]
 *
 * Get a personal token with `npx sanity debug --secrets` after `npx sanity login`.
 */
const [documentId, action = 'approve'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const siteIdx = process.argv.indexOf('--site');
const site = (siteIdx > 0 ? process.argv[siteIdx + 1] : process.env.NEXT_PUBLIC_SITE_URL) ?? 'http://localhost:3417';
const token = process.env.SANITY_AUTH_TOKEN;

if (!documentId || !['approve', 'revoke'].includes(action) || !token) {
  console.error('Usage: SANITY_AUTH_TOKEN=... npx tsx scripts/approve.ts <documentId> [approve|revoke] [--site URL]');
  process.exit(2);
}

async function main() {
  const res = await fetch(new URL('/api/approval', site), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ documentId, action }),
  });
  console.log(res.status, JSON.stringify(await res.json().catch(() => ({})), null, 2));
  process.exit(res.ok ? 0 : 1);
}

void main();

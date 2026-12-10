import { revalidateTag } from 'next/cache';
import { claimNonce } from '@/lib/cms-nonce';
import { verifyRevalidation } from '@/lib/cms-signature';
import { tagCacheDatabase } from '@/lib/d1/binding';
import { serverEnv } from '@/lib/env';
import { CMS_REVALIDATE_TAGS, normalizeSecret } from '@/lib/revalidate';

/**
 * CMS → website on-demand revalidation (Worker `aromaiceland-cms` → `aromaiceland-web`).
 * Contract: src/lib/cms-signature.ts (HMAC-SHA256 over "<timestamp>.<raw body>" with the
 * Worker secret CMS_REVALIDATE_SECRET, ±300 s clock skew, one use per nonce).
 *
 * Responses: 503 secret not configured · 401 bad/expired signature · 400 bad payload ·
 * 409 nonce already used · 200 { revalidated: true, tags }.
 * The Sanity webhook (/api/revalidate) keeps working for the Vercel deployment.
 */
const noStore = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  const secret = normalizeSecret(serverEnv().CMS_REVALIDATE_SECRET);
  if (secret.length < 32) {
    return Response.json({ revalidated: false, message: 'Revalidation secret is not configured' }, { status: 503, headers: noStore });
  }
  const rawBody = await request.text();
  if (rawBody.length > 4096) return Response.json({ revalidated: false, message: 'Body too large' }, { status: 400, headers: noStore });

  const verdict = verifyRevalidation({
    secret,
    timestampHeader: request.headers.get('x-cms-timestamp'),
    signatureHeader: request.headers.get('x-cms-signature'),
    rawBody,
    allowedTags: CMS_REVALIDATE_TAGS,
  });
  if (!verdict.ok) return Response.json({ revalidated: false, message: verdict.reason }, { status: verdict.status, headers: noStore });

  let fresh: boolean;
  try {
    fresh = await claimNonce(await tagCacheDatabase(), verdict.nonce);
  } catch (error) {
    console.error('[cms-revalidate] nonce store unavailable', error instanceof Error ? error.message : error);
    return Response.json({ revalidated: false, message: 'Temporarily unavailable' }, { status: 503, headers: noStore });
  }
  if (!fresh) return Response.json({ revalidated: false, message: 'Nonce already used' }, { status: 409, headers: noStore });

  // `expire: 0`: the next request renders with fresh D1 content (the owner sees a
  // published change on the first reload), exactly like the Sanity webhook.
  for (const tag of verdict.tags) revalidateTag(tag, { expire: 0 });
  return Response.json({ revalidated: true, tags: verdict.tags, now: Date.now() }, { headers: noStore });
}

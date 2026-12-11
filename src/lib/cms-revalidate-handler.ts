import { revalidateTag } from 'next/cache';
import { claimNonce } from '@/lib/cms-nonce';
import { verifyRevalidation } from '@/lib/cms-signature';
import { snapshotStore, tagCacheDatabase } from '@/lib/d1/binding';
import { bumpGeneration } from '@/lib/edge/html-cache';
import { REDIRECT_KV_KEY } from '@/lib/edge/redirects';
import { serverEnv } from '@/lib/env.server';
import { CMS_REVALIDATE_TAGS, isAcceptedCmsTag, normalizeSecret, resolveCmsTags } from '@/lib/revalidate';

/**
 * CMS → website on-demand revalidation (Worker `aromaiceland-cms` → `aromaiceland-web`), served at
 * POST /api/revalidate (the URL the deployed CMS is configured with; requests without an
 * X-CMS-Signature header are Sanity webhooks) and POST /api/cms/revalidate.
 * Contract: src/lib/cms-signature.ts (HMAC-SHA256 over "<timestamp>.<raw body>" with the Worker
 * secret CMS_REVALIDATE_SECRET, ±300 s clock skew, one use per nonce / signed request).
 *
 * Effects of a verified call:
 *  - the Next.js cache tags the CMS tags map to are revalidated (`expire: 0`: the next request
 *    renders fresh D1 content);
 *  - tag `redirects`: the redirect map in KV is dropped (src/lib/edge/redirects.ts);
 *  - on a custom domain the colo's edge HTML cache generation is bumped (src/lib/edge/html-cache.ts).
 *
 * Responses: 503 secret not configured · 401 bad/expired signature · 400 bad payload ·
 * 409 request already used · 200 { revalidated: true, tags, nextTags, redirects, edgePurged }.
 */
const noStore = { 'Cache-Control': 'no-store' };

export async function handleCmsRevalidate(request: Request): Promise<Response> {
  const secret = normalizeSecret(serverEnv().CMS_REVALIDATE_SECRET);
  if (secret.length < 32) {
    return Response.json({ revalidated: false, message: 'Revalidation secret is not configured' }, { status: 503, headers: noStore });
  }
  const rawBody = await request.text();
  if (rawBody.length > 16_384) return Response.json({ revalidated: false, message: 'Body too large' }, { status: 400, headers: noStore });

  const verdict = verifyRevalidation({
    secret,
    timestampHeader: request.headers.get('x-cms-timestamp'),
    signatureHeader: request.headers.get('x-cms-signature'),
    rawBody,
    allowedTags: CMS_REVALIDATE_TAGS,
    acceptTag: isAcceptedCmsTag,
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

  const resolved = resolveCmsTags(verdict.tags);
  for (const tag of resolved.nextTags) revalidateTag(tag, { expire: 0 });
  if (resolved.redirects) {
    try {
      await (await snapshotStore())?.delete?.(REDIRECT_KV_KEY);
    } catch (error) {
      console.error('[cms-revalidate] could not drop the redirect map', error instanceof Error ? error.message : error);
    }
  }
  let edgePurged = false;
  try {
    edgePurged = await bumpGeneration((globalThis as unknown as { caches?: { default?: Cache } }).caches?.default, request.url);
  } catch (error) {
    console.error('[cms-revalidate] edge cache purge failed', error instanceof Error ? error.message : error);
  }
  return Response.json(
    { revalidated: true, tags: verdict.tags, nextTags: resolved.nextTags, redirects: resolved.redirects, edgePurged, now: Date.now() },
    { headers: noStore },
  );
}

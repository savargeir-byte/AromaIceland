import type { KvMediaLike } from '../d1/database';
import { MEDIA_UPLOAD_PREFIX, ORIGINAL_SUFFIXES, parseMediaUploadKey, sniffContentType } from '../d1/media';
import { edgeCacheHost, type CacheLike } from './html-cache';

/**
 * CMS uploads (DECISIONS D-006, D-009..D-012): content-addressed files in KV
 * `aromaiceland-media`, served from a READ-ONLY binding as `/media/u/m/<sha256>/orig` and
 * `/media/u/m/<sha256>/<width>.webp`. A new upload appears on the website without a
 * redeploy. The key contains the content hash, so a response never changes: immutable
 * caching. A width variant the CMS did not create (wider than the original) is answered
 * with the original. Only content-addressed keys are served; SVG and other active
 * content types are never served as such (no script execution from uploads).
 *
 * Answered by the Worker entry (./entry.ts) before the OpenNext handler: going through the
 * Next.js server cost 150-250 ms CPU per image and pushed Workers Free into error 1102
 * (P0 2026-12-10). On a custom domain the colo's Cache API keeps a copy, so a repeat costs
 * no KV read. src/app/media/u/[...key]/route.ts uses the same function.
 */
const SERVED_TYPES = new Set(['image/webp', 'image/avif', 'image/jpeg', 'image/png', 'image/gif', 'video/mp4', 'video/webm']);
const IMMUTABLE = 'public, max-age=31536000, immutable';

type Meta = { contentType?: string };

export async function mediaUploadResponse(store: KvMediaLike | null | undefined, key: string): Promise<Response> {
  const parsed = parseMediaUploadKey(key);
  if (!parsed || !store) return notFound();

  let found = await store.getWithMetadata<Meta>(key, 'arrayBuffer');
  // A width the CMS did not generate (wider than the original): answer with the original.
  for (const suffix of parsed.variant === 'orig' ? [] : ORIGINAL_SUFFIXES) {
    if (found.value) break;
    found = await store.getWithMetadata<Meta>(`m/${parsed.hash}/${suffix}`, 'arrayBuffer');
  }
  if (!found.value) return notFound();

  const bytes = new Uint8Array(found.value);
  const declared = found.metadata?.contentType;
  const type = declared && SERVED_TYPES.has(declared) ? declared : sniffContentType(bytes);
  if (!type || !SERVED_TYPES.has(type)) return notFound();
  return new Response(bytes, {
    headers: {
      'Content-Type': type,
      'Content-Length': String(bytes.byteLength),
      'Cache-Control': IMMUTABLE,
      ETag: `"${parsed.hash}-${parsed.variant}"`,
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

function notFound() {
  // Short cache: a key may become available moments later (upload in progress).
  return new Response('Not found', { status: 404, headers: { 'Cache-Control': 'public, max-age=60' } });
}

/** GET/HEAD `/media/u/<key>` at the edge; null for every other request (falls through to OpenNext). */
export async function serveMediaUpload(
  request: Request,
  store: KvMediaLike | null | undefined,
  cache: CacheLike | null | undefined,
  background: (work: Promise<unknown>) => void,
): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const url = new URL(request.url);
  if (!url.pathname.startsWith(MEDIA_UPLOAD_PREFIX)) return null;
  const key = url.pathname.slice(MEDIA_UPLOAD_PREFIX.length);
  const head = request.method === 'HEAD';
  const cacheKey = cache && edgeCacheHost(url.hostname) && parseMediaUploadKey(key) ? new Request(`${url.origin}${url.pathname}`) : null;
  if (cacheKey) {
    const hit = await cache!.match(cacheKey).catch(() => undefined);
    if (hit) return head ? new Response(null, { status: hit.status, headers: hit.headers }) : hit;
  }
  const res = await mediaUploadResponse(store, key);
  if (cacheKey && res.status === 200) {
    background(cache!.put(cacheKey, res.clone()).catch(() => undefined));
  }
  return head ? new Response(null, { status: res.status, headers: res.headers }) : res;
}

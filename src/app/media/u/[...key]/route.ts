import { mediaStore } from '@/lib/d1/binding';
import { ORIGINAL_SUFFIXES, parseMediaUploadKey, sniffContentType } from '@/lib/d1/media';

/**
 * CMS uploads (DECISIONS D-006, D-009..D-012): content-addressed files in KV
 * `aromaiceland-media`, served from a READ-ONLY binding as `/media/u/m/<sha256>/orig` and
 * `/media/u/m/<sha256>/<width>.webp`. A new upload appears on the website without a
 * redeploy. The key contains the content hash, so a response never changes: immutable
 * caching. A width variant the CMS did not create (wider than the original) is answered
 * with the original. Only content-addressed keys are served; SVG and other active
 * content types are never served as such (no script execution from uploads).
 */
const SERVED_TYPES = new Set(['image/webp', 'image/avif', 'image/jpeg', 'image/png', 'image/gif', 'video/mp4', 'video/webm']);
const IMMUTABLE = 'public, max-age=31536000, immutable';

type Meta = { contentType?: string };

export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join('/');
  const parsed = parseMediaUploadKey(key);
  if (!parsed) return notFound();
  const store = await mediaStore();
  if (!store) return notFound();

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

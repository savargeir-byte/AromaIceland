/**
 * Media URLs on the D1 deployment (DECISIONS D-006, owner amendment D-009..D-012: no R2, no
 * Cloudflare Images). Pure helpers, no bindings.
 *
 *  - Existing/migrated public images: static, immutable files of the website Worker under
 *    `public/media/**` (migrated Sanity assets in `public/media/cms/**`, Agent B), resized
 *    through the pre-built `/_img/<w>/` WebP variants (src/lib/image-loader.ts).
 *  - CMS uploads: KV `aromaiceland-media`, content-addressed and immutable:
 *      m/<sha256>/orig[.<ext>]   the original file (KV metadata `contentType`)
 *      m/<sha256>/<width>.webp   WebP variants made by the CMS, widths from IMAGE_WIDTHS
 *    served by the website at `/media/u/<key>` (src/app/media/u/[...key]/route.ts) without a
 *    redeploy. The image loader asks for the nearest pre-generated width; a width the CMS
 *    did not make (larger than the original) falls back to the original. The row's
 *    width/height are passed to next/image, so the layout stays stable (no CLS).
 */

export const MEDIA_UPLOAD_PREFIX = '/media/u/';

const UPLOAD_KEY = /^m\/([0-9a-f]{64})\/(orig(?:\.(?:webp|jpe?g|png|avif|gif|mp4|webm))?|(\d{2,4})\.webp)$/;

/** Keys tried, in order, for an upload's original (with or without a file extension). */
export const ORIGINAL_SUFFIXES = ['orig', 'orig.webp', 'orig.jpg', 'orig.jpeg', 'orig.png', 'orig.avif', 'orig.gif'] as const;

/** Only content-addressed upload keys are served; anything else in the namespace is not. */
export function parseMediaUploadKey(key: string): { hash: string; variant: 'orig' | number } | null {
  const m = UPLOAD_KEY.exec(key);
  if (!m) return null;
  return { hash: m[1]!, variant: m[3] ? Number(m[3]) : 'orig' };
}

export function isMediaUploadKey(key: string): boolean {
  return parseMediaUploadKey(key) !== null;
}

/** Public URL of an upload's original, from its KV key or its sha256. */
export function mediaUploadUrl(keyOrHash: string): string | undefined {
  if (/^[0-9a-f]{64}$/.test(keyOrHash)) return `${MEDIA_UPLOAD_PREFIX}m/${keyOrHash}/orig`;
  const parsed = parseMediaUploadKey(keyOrHash);
  if (!parsed) return undefined;
  return parsed.variant === 'orig' ? `${MEDIA_UPLOAD_PREFIX}${keyOrHash}` : `${MEDIA_UPLOAD_PREFIX}m/${parsed.hash}/orig`;
}

/** `/media/u/m/<hash>/orig[.ext]` → `/media/u/m/<hash>/<width>.webp`; other URLs unchanged. */
export function mediaUploadVariantUrl(src: string, width: number): string {
  const m = /^\/media\/u\/m\/([0-9a-f]{64})\/orig(\.[a-z0-9]{2,5})?$/.exec(src);
  return m ? `${MEDIA_UPLOAD_PREFIX}m/${m[1]}/${width}.webp` : src;
}

/** Static (migrated) media paths must stay below /media/ and never leave it. */
export function isStaticMediaPath(path: string): boolean {
  return /^\/media\/[A-Za-z0-9._\-/]+$/.test(path) && !path.includes('..') && !path.startsWith(MEDIA_UPLOAD_PREFIX);
}

/** Content type from the first bytes, for uploads stored without KV metadata. */
export function sniffContentType(bytes: Uint8Array): string | undefined {
  const s = (o: number, sig: number[]) => sig.every((b, i) => bytes[o + i] === b);
  if (s(0, [0x52, 0x49, 0x46, 0x46]) && s(8, [0x57, 0x45, 0x42, 0x50])) return 'image/webp';
  if (s(0, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (s(0, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (s(0, [0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  if (s(4, [0x66, 0x74, 0x79, 0x70])) {
    const brand = String.fromCharCode(...bytes.slice(8, 12));
    if (brand.startsWith('avi')) return 'image/avif';
    return 'video/mp4';
  }
  if (s(0, [0x1a, 0x45, 0xdf, 0xa3])) return 'video/webm';
  return undefined;
}

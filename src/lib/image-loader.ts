/**
 * next/image loader for hosts without a built-in optimiser (Cloudflare Workers).
 * Enabled by next.config.ts only when IMAGE_LOADER=cdn (set by scripts/cf-build.mjs);
 * Vercel keeps Next's own optimiser.
 *
 *  - Sanity images: Sanity's image CDN resizes them (w, q, auto=format), free on the
 *    Sanity plan and without any work in the Worker. The editor's crop (`rect`) is kept;
 *    a fixed `h` is scaled with the width so the aspect ratio stays the same.
 *  - Local images under /media (incl. migrated CMS media in /media/cms on the D1 deployment):
 *    pre-built WebP width variants in /_img/<width>/ made by scripts/image-variants.mjs at
 *    build time (static assets, no runtime cost).
 *  - CMS uploads (/media/u/m/<sha256>/orig, served from KV by the Worker): the CMS stores
 *    WebP width variants m/<sha256>/<width>.webp for IMAGE_WIDTHS; the nearest one is used
 *    (the route answers a missing, wider-than-original width with the original). The
 *    provider passes the original's width/height to next/image (no CLS).
 *  - On the D1 deployment no Sanity URL is ever produced, so the Sanity branch stays unused;
 *    it is kept for the Sanity-backed baseline Worker.
 *
 * remotePatterns does not apply to custom loaders, so the host and project are checked
 * here; anything else is returned unchanged (and the CSP img-src still applies).
 */
import { mediaUploadVariantUrl } from './d1/media';

export const IMAGE_WIDTHS = [96, 256, 384, 640, 828, 1080, 1280, 1920] as const;

const SANITY_PREFIX = `https://cdn.sanity.io/images/${process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i'}/`;

/** Smallest pre-built width that covers the requested one. */
export function variantWidth(width: number): number {
  return IMAGE_WIDTHS.find((w) => w >= width) ?? 1920;
}

export default function imageLoader({ src, width, quality }: { src: string; width: number; quality?: number }): string {
  if (src.startsWith(SANITY_PREFIX)) {
    const url = new URL(src);
    const w = Number(url.searchParams.get('w'));
    const h = Number(url.searchParams.get('h'));
    if (w > 0 && h > 0) url.searchParams.set('h', String(Math.round((h * width) / w)));
    url.searchParams.set('w', String(width));
    url.searchParams.set('q', String(quality ?? 75));
    if (!url.searchParams.has('fm')) url.searchParams.set('auto', 'format');
    return url.toString();
  }
  if (src.startsWith('/media/u/')) return mediaUploadVariantUrl(src, variantWidth(width));
  if (src.startsWith('/media/') && src.endsWith('.webp')) return `/_img/${variantWidth(width)}${src}`;
  return src;
}

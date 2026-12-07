import { createImageUrlBuilder } from '@sanity/image-url';
import type { ImageAsset } from '../lib/content/types';
import { dataset, isSanityProjectConfigured, projectId } from './env';

/**
 * Image helpers. Pure (no server-only imports) so they can run anywhere.
 *
 * GROQ projection that produces `SanityImageResult` – use `IMAGE_PROJECTION`
 * from the provider so the shape always matches.
 */

export interface SanityImageResult {
  alt?: string | null;
  hotspot?: { x?: number | null; y?: number | null } | null;
  crop?: { top?: number | null; bottom?: number | null; left?: number | null; right?: number | null } | null;
  asset?: {
    _id: string;
    url?: string | null;
    metadata?: {
      lqip?: string | null;
      dimensions?: { width?: number | null; height?: number | null } | null;
    } | null;
  } | null;
}

const builder = isSanityProjectConfigured ? createImageUrlBuilder({ projectId, dataset }) : null;

/** Base CDN URL honouring the editor's crop, with automatic format (WebP/AVIF). */
export function urlForImage(image: SanityImageResult): string | undefined {
  const asset = image.asset;
  if (!asset?._id) return undefined;
  if (!builder) return asset.url ?? undefined;
  return builder
    .image({ asset: { _ref: asset._id, _type: 'reference' }, crop: image.crop ?? undefined, hotspot: undefined })
    .auto('format')
    .url();
}

/** Append width/quality to a Sanity CDN URL (e.g. for `srcset`). */
export function sizedImageUrl(url: string, width: number, quality = 80): string {
  const u = new URL(url);
  u.searchParams.set('w', String(Math.round(width)));
  u.searchParams.set('q', String(quality));
  return u.toString();
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Pixel dimensions after the editor's crop has been applied. */
function croppedDimensions(image: SanityImageResult): { width?: number; height?: number } {
  const dims = image.asset?.metadata?.dimensions;
  if (!dims?.width || !dims.height) return {};
  const crop = image.crop;
  const w = dims.width * (1 - clamp01(crop?.left ?? 0) - clamp01(crop?.right ?? 0));
  const h = dims.height * (1 - clamp01(crop?.top ?? 0) - clamp01(crop?.bottom ?? 0));
  return { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) };
}

/**
 * Map a projected Sanity image to the provider-neutral `ImageAsset`.
 * Returns `undefined` when no asset has been uploaded.
 */
export function toImageAsset(
  image: SanityImageResult | null | undefined,
  fallbackAlt = '',
): ImageAsset | undefined {
  if (!image?.asset?._id) return undefined;
  const result: ImageAsset = {
    url: urlForImage(image),
    alt: image.alt?.trim() || fallbackAlt,
    ...croppedDimensions(image),
  };
  const { x, y } = image.hotspot ?? {};
  if (typeof x === 'number' && typeof y === 'number') {
    // Sanity stores the hotspot relative to the ORIGINAL image; the URL is
    // already cropped, so re-express it relative to the cropped area.
    const left = clamp01(image.crop?.left ?? 0);
    const right = clamp01(image.crop?.right ?? 0);
    const top = clamp01(image.crop?.top ?? 0);
    const bottom = clamp01(image.crop?.bottom ?? 0);
    const spanX = 1 - left - right;
    const spanY = 1 - top - bottom;
    result.hotspot = {
      x: spanX > 0 ? clamp01((x - left) / spanX) : clamp01(x),
      y: spanY > 0 ? clamp01((y - top) / spanY) : clamp01(y),
    };
  }
  const lqip = image.asset.metadata?.lqip;
  if (lqip) result.lqip = lqip;
  return result;
}

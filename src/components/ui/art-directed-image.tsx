import type { CSSProperties } from 'react';
import { getImageProps } from 'next/image';
import type { ImageAsset } from '@/lib/content/types';
import { cn } from '@/lib/cn';

const objectPosition = (img: ImageAsset) => (img.hotspot ? `${img.hotspot.x * 100}% ${img.hotspot.y * 100}%` : undefined);

/**
 * A CMS photograph that fills its (positioned) parent, with an optional
 * separate phone crop. Both crops honour the Studio hotspot via
 * `object-position`; the browser downloads only the crop it shows.
 * Renders nothing for images without a URL (generated artwork).
 */
export function ArtDirectedImage({
  image,
  mobileImage,
  sizes,
  mobileSizes = '100vw',
  priority = false,
  decorative = false,
  className,
}: {
  image: ImageAsset;
  mobileImage?: ImageAsset;
  sizes: string;
  mobileSizes?: string;
  priority?: boolean;
  decorative?: boolean;
  className?: string;
}) {
  if (!image.url) return null;
  const mobile = mobileImage?.url ? mobileImage : image;
  const common = {
    alt: decorative ? '' : image.alt,
    quality: 75,
    loading: priority ? ('eager' as const) : ('lazy' as const),
    fetchPriority: priority ? ('high' as const) : ('auto' as const),
  };
  const { props: d } = getImageProps({ ...common, sizes, src: image.url, width: image.width ?? 1600, height: image.height ?? 1000 });
  const { props: m } = getImageProps({ ...common, sizes: mobileSizes, src: mobile.url!, width: mobile.width ?? 1080, height: mobile.height ?? 1350 });
  const dPos = objectPosition(image) ?? '50% 50%';
  return (
    <picture className={cn('art-directed', className)} style={{ '--pos-d': dPos, '--pos-m': objectPosition(mobile) ?? dPos } as CSSProperties}>
      <source media="(min-width: 768px)" srcSet={d.srcSet} sizes={sizes} width={d.width} height={d.height} />
      <source media="(max-width: 767px)" srcSet={m.srcSet} sizes={mobileSizes} width={m.width} height={m.height} />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- alt comes from getImageProps */}
      <img {...d} style={{ backgroundImage: image.lqip ? `url(${image.lqip})` : undefined }} />
    </picture>
  );
}

import Image from 'next/image';
import type { ImageAsset } from '@/lib/content/types';
import { cn } from '@/lib/cn';
import { Art } from './art';

/**
 * Renders a CMS image through next/image (responsive, lazy by default) or the
 * generated demonstration artwork when no real image exists.
 * The parent must be `relative` with a defined aspect ratio.
 */
export function ContentImage({
  image,
  sizes,
  priority = false,
  className,
  decorative = false,
}: {
  image: ImageAsset;
  sizes: string;
  priority?: boolean;
  className?: string;
  decorative?: boolean;
}) {
  if (image.url) {
    const pos = image.hotspot ? `${image.hotspot.x * 100}% ${image.hotspot.y * 100}%` : undefined;
    return (
      <Image
        src={image.url}
        alt={decorative ? '' : image.alt}
        fill
        sizes={sizes}
        priority={priority}
        placeholder={image.lqip ? 'blur' : 'empty'}
        blurDataURL={image.lqip}
        className={cn('object-cover', className)}
        style={pos ? { objectPosition: pos } : undefined}
      />
    );
  }
  const art = image.art ?? { seed: 1, hue: 270, motif: 'aurora' as const };
  return (
    <div className={cn('absolute inset-0', className)}>
      <Art seed={art.seed} hue={art.hue} motif={art.motif} title={image.alt} decorative={decorative} />
    </div>
  );
}

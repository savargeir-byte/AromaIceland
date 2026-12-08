'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ImageAsset } from '@/lib/content/types';
import { Art } from '@/components/ui/art';
import { cn } from '@/lib/cn';
import Image from 'next/image';

function Visual({ image, sizes, priority }: { image: ImageAsset; sizes: string; priority?: boolean }) {
  if (image.url) {
    return <Image src={image.url} alt={image.alt} fill sizes={sizes} priority={priority} className="object-cover" />;
  }
  const art = image.art ?? { seed: 1, hue: 270, motif: 'aurora' as const };
  return <Art seed={art.seed} hue={art.hue} motif={art.motif} title={image.alt} />;
}

export function ProductGallery({ images }: { images: ImageAsset[] }) {
  const t = useTranslations('product');
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];
  if (!current) return null;
  return (
    <div className="flex min-w-0 flex-col gap-4 lg:flex-row-reverse" aria-label={t('gallery')} role="region">
      <div className="photo-plate relative aspect-square min-w-0 flex-1 rounded-[var(--radius-tile)] border border-line shadow-[0_50px_100px_-50px_rgb(147_51_234/0.6)]">
        <Visual image={current} sizes="(min-width: 1024px) 50vw, 100vw" priority />
      </div>
      {images.length > 1 ? (
        <ul className="no-scrollbar flex gap-3 overflow-x-auto lg:w-20 lg:flex-col">
          {images.map((img, i) => (
            <li key={i} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={t('showImage', { index: i + 1, total: images.length })}
                aria-current={i === active ? 'true' : undefined}
                className={cn(
                  'photo-plate relative block aspect-square w-16 rounded-xl border-2 transition-[border-color,opacity] lg:w-20',
                  i === active ? 'border-accent-soft' : 'border-transparent opacity-60 hover:opacity-100',
                )}
              >
                <span aria-hidden className="absolute inset-0">
                  {img.url ? (
                    <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
                  ) : (
                    <Art seed={img.art?.seed ?? 1} hue={img.art?.hue ?? 270} motif={img.art?.motif ?? 'aurora'} decorative />
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

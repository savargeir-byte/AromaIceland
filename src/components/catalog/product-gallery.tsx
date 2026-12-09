'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { ImageAsset } from '@/lib/content/types';
import { Art } from '@/components/ui/art';
import { cn } from '@/lib/cn';
import Image from 'next/image';

function Visual({ image, sizes, preload }: { image: ImageAsset; sizes: string; preload?: boolean }) {
  if (image.url) {
    return <Image src={image.url} alt={image.alt} fill sizes={sizes} preload={preload} className="object-cover" />;
  }
  const art = image.art ?? { seed: 1, hue: 214, motif: 'aurora' as const };
  return <Art seed={art.seed} hue={art.hue} motif={art.motif} title={image.alt} />;
}

/**
 * Product photographs sit on a cool light plate inside a steel frame: a lit
 * top edge, a soft cobalt glow underneath and a thin inner keyline.
 */
export function ProductGallery({ images }: { images: ImageAsset[] }) {
  const t = useTranslations('product');
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];
  if (!current) return null;
  return (
    <div
      className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:flex-row-reverse lg:items-start lg:self-start"
      aria-label={t('gallery')}
      role="region"
    >
      <div className="relative min-w-0 flex-1 rounded-[var(--radius-tile)] border border-line-strong bg-ink-800 p-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_50px_100px_-50px_rgb(91_141_184/0.45),0_30px_60px_-30px_rgb(0_0_0/0.9)] sm:p-2.5">
        <div className="photo-plate relative aspect-square rounded-[calc(var(--radius-tile)-0.5rem)] ring-1 ring-inset ring-black/5">
          <Visual image={current} sizes="(min-width: 1024px) 50vw, 100vw" preload />
        </div>
      </div>
      {images.length > 1 ? (
        <ul className="no-scrollbar flex gap-3 overflow-x-auto p-1 lg:w-[5.5rem] lg:flex-col">
          {images.map((img, i) => (
            <li key={i} className="shrink-0">
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={t('showImage', { index: i + 1, total: images.length })}
                aria-current={i === active ? 'true' : undefined}
                className={cn(
                  'photo-plate relative block aspect-square w-16 rounded-xl ring-2 ring-offset-2 ring-offset-ink-900 transition-[box-shadow,opacity] lg:w-20',
                  i === active
                    ? 'ring-accent-soft shadow-[0_0_20px_-4px_rgb(143_184_222/0.6)]'
                    : 'opacity-70 ring-transparent hover:opacity-100 hover:ring-line-strong',
                )}
              >
                <span aria-hidden className="absolute inset-0">
                  {img.url ? (
                    <Image src={img.url} alt="" fill sizes="80px" className="object-cover" />
                  ) : (
                    <Art seed={img.art?.seed ?? 1} hue={img.art?.hue ?? 214} motif={img.art?.motif ?? 'aurora'} decorative />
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

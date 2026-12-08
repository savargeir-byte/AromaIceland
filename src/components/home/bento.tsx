import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { BentoTile, HomeSection } from '@/lib/content/types';
import { ContentImage } from '@/components/ui/content-image';
import { HeroArtwork, ArtBackdrop } from '@/components/art/hero-art';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { BentoTilt } from './bento-tilt';

const ART_SIZES: Record<BentoTile['size'], string> = {
  feature: 'w-[78%] md:w-[62%]',
  tall: 'w-[92%]',
  square: 'w-[70%]',
  wide: 'w-[46%] md:w-[38%]',
};

const IMAGE_SIZES: Record<BentoTile['size'], string> = {
  feature: '(min-width: 1024px) 60vw, 100vw',
  tall: '(min-width: 1024px) 30vw, 50vw',
  square: '(min-width: 1024px) 30vw, 50vw',
  wide: '(min-width: 1024px) 60vw, 100vw',
};

function TileVisual({ tile, uid }: { tile: BentoTile; uid: string }) {
  if (tile.image?.url) {
    return (
      <div className="bento-art">
        <ContentImage image={tile.image} decorative sizes={IMAGE_SIZES[tile.size]} />
      </div>
    );
  }
  return (
    <div className="bento-art flex items-center justify-center">
      <div className={`${ART_SIZES[tile.size]} ${tile.size === 'wide' ? 'ml-auto mr-[6%]' : '-mt-[12%]'}`}>
        <HeroArtwork motif={tile.art ?? 'orb'} uid={uid} />
      </div>
    </div>
  );
}

function TileInner({ tile, uid }: { tile: BentoTile; uid: string }) {
  const big = tile.size === 'feature';
  return (
    <>
      <ArtBackdrop />
      <TileVisual tile={tile} uid={uid} />
      <div className="bento-light" />
      <div className="bento-scrim" />
      <div className="bento-text flex items-end justify-between gap-4">
        <div className="min-w-0">
          {tile.eyebrow ? <p className="eyebrow mb-3 text-[0.68rem]">{tile.eyebrow}</p> : null}
          <h3 className={big ? 'font-display text-display-lg text-fg' : 'font-display text-[clamp(1.45rem,1.1rem+1vw,2rem)] leading-tight text-fg'}>
            {tile.title}
          </h3>
          {tile.description ? (
            <div className="bento-desc">
              <div>
                <p className="max-w-md pt-3 text-sm leading-relaxed text-fg-muted md:text-[0.95rem]">{tile.description}</p>
              </div>
            </div>
          ) : null}
        </div>
        {tile.href ? (
          <span aria-hidden className="bento-arrow inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-white/20 bg-ink-900/40 text-fg backdrop-blur-sm">
            <ArrowUpRight className="size-4" />
          </span>
        ) : null}
      </div>
    </>
  );
}

/**
 * Animated bento tiles (P03): an asymmetric editorial grid built from size
 * presets. Each tile is ONE link (keyboard reachable, visible focus), with
 * slow image drift/zoom, a lighting overlay, 3D tilt on fine pointers and a
 * scroll reveal. Everything degrades to a static grid without JS or with
 * reduced motion.
 */
export function BentoSection({ section, id }: { section: HomeSection; id: string }) {
  const tiles = section.tiles ?? [];
  if (tiles.length === 0) return null;
  return (
    <section aria-labelledby={`${id}-title`} data-section={id} data-bento className="relative isolate py-20 md:py-32" data-lighting={section.lighting ?? 'amethyst'}>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70%] bg-[radial-gradient(60%_60%_at_80%_0%,var(--l3),transparent_70%)] opacity-60" />
      <div className="container-page">
        <SectionHeading id={`${id}-title`} eyebrow={section.eyebrow} title={section.title} intro={section.intro} />
        <ul className="bento-grid mt-12 md:mt-16" data-testid="bento-grid">
          {tiles.map((tile, i) => {
            const uid = `${id}-${tile.key}`;
            return (
              <Reveal
                as="li"
                key={tile.key}
                index={i % 3}
                className="bento-tile"
                data-size={tile.size}
                data-motion={tile.motion}
                data-lighting={tile.lighting}
              >
                {tile.href ? (
                  <Link href={tile.href} className="bento-card" data-testid="bento-tile">
                    <TileInner tile={tile} uid={uid} />
                  </Link>
                ) : (
                  <div className="bento-card" data-testid="bento-tile">
                    <TileInner tile={tile} uid={uid} />
                  </div>
                )}
              </Reveal>
            );
          })}
        </ul>
      </div>
      <BentoTilt />
    </section>
  );
}

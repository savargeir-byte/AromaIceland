import type { CSSProperties } from 'react';
import Image, { getImageProps } from 'next/image';
import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { BentoProduct, BentoTile, HomeSection, ImageAsset } from '@/lib/content/types';
import { HeroArtwork, ArtBackdrop } from '@/components/art/hero-art';
import { SectionHeading } from '@/components/ui/section-heading';
import { Reveal } from '@/components/ui/reveal';
import { cn } from '@/lib/cn';
import { BentoTilt } from './bento-tilt';
import { desktopSpans, phoneColumns, phoneFullRow, tabletHalf } from '@/lib/bento-layout';
import { SectionBackdrop, sectionVisual } from './section-backdrop';

/**
 * Each tile gets its own treatment so the grid never reads as eight copies of
 * one card (P08): the feature tile leads with a lit glass caption; the others
 * cycle through plain, steel duotone (colour returns on hover/focus), a large
 * engraved numeral and a frosted caption plate. Purely visual – every tile
 * keeps the same link, title and always-visible text.
 */
const TREATMENTS = ['plain', 'duotone', 'numeral', 'glass'] as const;
export type TileTreatment = (typeof TREATMENTS)[number] | 'feature';
export const tileTreatment = (tile: Pick<BentoTile, 'size'>, index: number): TileTreatment =>
  tile.size === 'feature' ? 'feature' : TREATMENTS[index % TREATMENTS.length]!;

const ART_SIZES: Record<BentoTile['size'], string> = {
  feature: 'w-[70%] md:w-[52%]',
  tall: 'w-[86%]',
  square: 'w-[62%]',
  wide: 'w-[44%] md:w-[34%]',
};

/** Rendered widths: desktop grid (6 columns inside a 90rem container), tablet and phone. */
function imageSizes(tile: BentoTile, fullOnPhone: boolean): string {
  const wide = tile.size === 'feature' || tile.size === 'wide';
  const desktop = wide ? '(min-width: 1440px) 880px, (min-width: 1024px) 62vw' : '(min-width: 1440px) 440px, (min-width: 1024px) 31vw';
  return `${desktop}, ${wide || fullOnPhone ? '100vw' : '50vw'}`;
}

/** Phones (< 768px) get the portrait crop when there is one. */
const MOBILE_QUERY = '(max-width: 767px)';

const position = (img: ImageAsset) => (img.hotspot ? `${img.hotspot.x * 100}% ${img.hotspot.y * 100}%` : undefined);

/**
 * Art-directed background photograph. A <picture> lets the browser pick and
 * download exactly ONE source (portrait crop on phones, landscape from 768px);
 * both are optimised by next/image. Decorative: the tile's HTML title names
 * the link, so the image carries alt="".
 */
function TilePicture({ tile, sizes }: { tile: BentoTile; sizes: string }) {
  const desktop = tile.image!;
  const mobile = tile.mobileImage?.url ? tile.mobileImage : undefined;
  const common = { alt: '', sizes, quality: 85, loading: 'lazy' as const };
  const { props: d } = getImageProps({ ...common, src: desktop.url!, width: desktop.width ?? 1600, height: desktop.height ?? 1000 });
  const m = mobile ? getImageProps({ ...common, src: mobile.url!, width: mobile.width ?? 900, height: mobile.height ?? 1125 }).props : undefined;
  const style = {
    '--pos-d': position(desktop) ?? '50% 50%',
    '--pos-m': (mobile && position(mobile)) ?? position(desktop) ?? '50% 50%',
  } as CSSProperties;
  return (
    <picture style={style}>
      {m ? <source media={MOBILE_QUERY} srcSet={m.srcSet} sizes={sizes} width={m.width} height={m.height} /> : null}
      {/* eslint-disable-next-line jsx-a11y/alt-text -- decorative, alt="" from getImageProps */}
      <img {...d} data-testid="bento-image" />
    </picture>
  );
}

/** Transparent cut-out floating above the photograph (decorative). */
function TileForeground({ image }: { image: ImageAsset }) {
  return (
    <div aria-hidden className="bento-fg">
      <div className="bento-fg-float">
        <Image src={image.url!} alt="" width={image.width ?? 800} height={image.height ?? 800} sizes="(min-width: 1024px) 18rem, 40vw" />
      </div>
    </div>
  );
}

const PRODUCT_SIZES = '(min-width: 1440px) 22rem, (min-width: 1024px) 18vw, 45vw';

/**
 * A genuine catalog photograph on its own layer (never merged into the
 * background): a studio shot keeps its own backdrop and becomes a lit print,
 * a transparent cut-out stands free. Both rest on a dark basalt platform above
 * a still water line that mirrors them. Decorative: the tile title names the link.
 */
function TileProduct({ product }: { product: BentoProduct }) {
  const { image } = product;
  const shot = (
    <Image src={image.url!} alt="" width={image.width ?? 1080} height={image.height ?? 1080} sizes={PRODUCT_SIZES} loading="lazy" />
  );
  return (
    <div
      aria-hidden
      className="bento-product"
      data-pos={product.position}
      data-mpos={product.mobilePosition}
      data-scale={product.scale}
      data-frame={product.frame}
    >
      <div className="bento-product-plinth" />
      <div className="bento-product-float">
        <div className="bento-product-shot">{shot}</div>
        <div className="bento-product-mirror">{shot}</div>
      </div>
    </div>
  );
}

/** Background for a product tile without a photograph: basalt, cold light and a water line, all in CSS. */
function ProductStage() {
  return (
    <div className="bento-stage">
      <div className="bento-stage-columns" />
      <div className="bento-stage-water" />
    </div>
  );
}

function TileInner({ tile, uid, fullOnPhone, index }: { tile: BentoTile; uid: string; fullOnPhone: boolean; index: number }) {
  const big = tile.size === 'feature';
  const hasImage = Boolean(tile.image?.url);
  return (
    <>
      <span aria-hidden className="bento-edge" />
      <div aria-hidden className="bento-media">
        {hasImage ? (
          <div className="bento-motion">
            <TilePicture tile={tile} sizes={imageSizes(tile, fullOnPhone)} />
          </div>
        ) : tile.product ? (
          <ProductStage />
        ) : (
          <>
            <ArtBackdrop />
            <div className="bento-art flex items-center justify-center">
              <div className={cn(ART_SIZES[tile.size], tile.size === 'wide' ? 'ml-auto mr-[6%]' : '-mt-[12%]')}>
                <HeroArtwork motif={tile.art ?? 'orb'} uid={uid} />
              </div>
            </div>
          </>
        )}
      </div>
      {tile.foreground?.url ? <TileForeground image={tile.foreground} /> : null}
      <div aria-hidden className="bento-light" />
      <div aria-hidden className="bento-scrim" />
      {tile.product ? <TileProduct product={tile.product} /> : null}
      <div aria-hidden className="bento-spot" />
      <span aria-hidden className="bento-index">
        {String(index + 1).padStart(2, '0')}
      </span>
      <div className="bento-text">
        {tile.eyebrow ? <p className="bento-chip">{tile.eyebrow}</p> : null}
        <h3 className={cn('bento-title', big ? 'text-display-lg' : 'text-[clamp(1.3rem,0.95rem+1.1vw,2rem)]')}>{tile.title}</h3>
        {tile.description ? (
          <div className="bento-desc">
            <div>
              <p
                className={cn(
                  'text-sm leading-relaxed text-fg-soft md:text-[0.95rem]',
                  tile.textPlacement.endsWith('center') ? 'mx-auto max-w-sm' : 'max-w-md',
                )}
              >
                {tile.description}
              </p>
            </div>
          </div>
        ) : null}
      </div>
      {tile.href ? (
        <span aria-hidden className="bento-arrow">
          <ArrowUpRight className="size-4" />
        </span>
      ) : null}
    </>
  );
}

/**
 * Image-led bento tiles (V3): an asymmetric editorial grid built from size
 * presets. Each tile is ONE link (keyboard reachable, focus = hover state) with
 * an art-directed photograph, an optional floating foreground object or a
 * genuine product photograph on a basalt stage, a
 * lighting wash per preset, a legibility overlay and HTML text placed by the
 * editor. Motion: slow image drift/zoom while on screen, a lift + zoom on
 * hover/focus, a subtle 3D tilt on fine pointers and a scroll reveal – all of
 * it off for reduced motion and without JavaScript.
 */
export function BentoSection({ section, id }: { section: HomeSection; id: string }) {
  const tiles = section.tiles ?? [];
  if (tiles.length === 0) return null;
  const spans = desktopSpans(tiles);
  const look = sectionVisual(section);
  const fullOnPhone = phoneFullRow(tiles);
  // Phone column of each half-width tile: the right column is staggered down (mobile-only composition).
  const phoneCol = phoneColumns(tiles, fullOnPhone);
  const halfOnTablet = tabletHalf(tiles, spans);
  return (
    <section
      aria-labelledby={`${id}-title`}
      data-section={id}
      data-bento
      className="home-section relative isolate py-12 md:py-16 xl:py-20"
      data-lighting={section.lighting ?? 'steel'}
      {...look.attrs}
      style={look.style}
    >
      {look.background === 'steel' ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[70%] bg-[radial-gradient(60%_60%_at_80%_0%,var(--l3),transparent_70%)] opacity-70"
        />
      ) : (
        <SectionBackdrop section={section} background={look.background} />
      )}
      <div className="container-page">
        <SectionHeading id={`${id}-title`} eyebrow={section.eyebrow} title={section.title} intro={section.intro} />
        <ul className="bento-grid mt-8 md:mt-12" data-testid="bento-grid">
          {tiles.map((tile, i) => {
            const uid = `${id}-${tile.key}`;
            return (
              <Reveal
                as="li"
                key={tile.key}
                index={i}
                className="bento-tile"
                data-size={tile.size}
                data-motion={tile.motion}
                data-lighting={tile.lighting}
                data-overlay={tile.overlay}
                data-place={tile.textPlacement}
                data-aspect={tile.aspect}
                data-full={fullOnPhone[i] ? '' : undefined}
                data-col={phoneCol[i] === undefined ? undefined : String(phoneCol[i])}
                data-desk={spans.get(i)}
                data-tab={halfOnTablet[i] ? 'half' : undefined}
                data-has-image={tile.image?.url ? '' : undefined}
                data-has-product={tile.product ? '' : undefined}
                data-intensity={tile.intensity}
                data-treatment={tileTreatment(tile, i)}
              >
                {tile.href ? (
                  <Link href={tile.href} className="bento-card" data-testid="bento-tile">
                    <TileInner tile={tile} uid={uid} fullOnPhone={Boolean(fullOnPhone[i])} index={i} />
                  </Link>
                ) : (
                  <div className="bento-card" data-testid="bento-tile">
                    <TileInner tile={tile} uid={uid} fullOnPhone={Boolean(fullOnPhone[i])} index={i} />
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

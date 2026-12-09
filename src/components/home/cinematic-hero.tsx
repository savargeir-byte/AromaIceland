import type { CSSProperties } from 'react';
import Image, { getImageProps } from 'next/image';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import type { Hero, HeroLayer, HeroScene, ImageAsset } from '@/lib/content/types';
import { normalizeHeroVisual } from '@/lib/content/presets';
import { ButtonLink } from '@/components/ui/button';
import { RevealWords } from '@/components/ui/accent-title';
import { HeroArtwork } from '@/components/art/hero-art';
import { HeroStage, type StageScene } from './hero-stage';

const LAYER_SIZES = { sm: '(min-width: 768px) 11rem, 6.5rem', md: '(min-width: 768px) 18rem, 15rem', lg: '(min-width: 768px) 27rem, 15rem' } as const;

const BLANK_GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

const objectPosition = (img: ImageAsset) => (img.hotspot ? `${img.hotspot.x * 100}% ${img.hotspot.y * 100}%` : undefined);

/** The card's rendered width; the backdrop reuses it so the browser fetches the file once. */
const CARD_SIZES = '(min-width: 1536px) 40rem, (min-width: 1024px) 42vw, 1px';
/** Immersive / minimal presets: no card, the backdrop is the sharp, full-width photograph. */
const FULL_SIZES = '100vw';

function sceneImageProps(scene: HeroScene, first: boolean, deskSizes: string = CARD_SIZES) {
  const desktop = scene.image;
  if (!desktop?.url) return null;
  const mobile = scene.mobileImage?.url ? scene.mobileImage : desktop;
  const common = {
    alt: '',
    quality: 75,
    loading: first ? ('eager' as const) : ('lazy' as const),
    fetchPriority: first ? ('high' as const) : ('low' as const),
  };
  const { props: d } = getImageProps({ ...common, sizes: deskSizes, src: desktop.url, width: desktop.width ?? 2400, height: desktop.height ?? 1350 });
  const { props: m } = getImageProps({ ...common, sizes: '100vw', src: mobile.url!, width: mobile.width ?? 1080, height: mobile.height ?? 1440 });
  return { d, m, dPos: objectPosition(desktop), mPos: objectPosition(mobile) };
}

/**
 * Full-bleed photograph behind the scene. Phones and tablets (< 1024px) see it
 * sharp, in its mobile crop, with the copy on the lower third. On wide screens
 * the same frame becomes a quiet steel duotone ghost (the colour photograph is
 * the floating card), so the copy side stays calm without a muddy blur.
 * <picture> lets the browser download exactly ONE file per breakpoint; the
 * wide source shares the card's srcset and sizes, so it is fetched once.
 */
function SceneBackdrop({ scene, first, deskSizes }: { scene: HeroScene; first: boolean; deskSizes: string }) {
  const p = sceneImageProps(scene, first, deskSizes);
  if (!p) return null;
  const { d, m, dPos, mPos } = p;
  return (
    <div className="hero-photo" style={{ '--pos-d': dPos ?? '50% 50%', '--pos-m': mPos ?? dPos ?? '50% 50%' } as CSSProperties}>
      <picture>
        <source media="(min-width: 1024px)" srcSet={d.srcSet} sizes={deskSizes} width={d.width} height={d.height} />
        <source media="(max-width: 1023px)" srcSet={m.srcSet} sizes="100vw" width={m.width} height={m.height} />
        {/* eslint-disable-next-line jsx-a11y/alt-text -- decorative backdrop, alt="" from getImageProps */}
        <img {...m} className="hero-photo-main" data-testid={first ? 'hero-image' : undefined} />
      </picture>
    </div>
  );
}

/**
 * Wide screens: the scene photograph in a lit, floating frame (the middle
 * parallax layer). Phones get a 1px placeholder, so nothing extra downloads.
 */
function SceneCard({ scene, first }: { scene: HeroScene; first: boolean }) {
  const p = sceneImageProps(scene, first);
  if (!p) return null;
  const { d, dPos } = p;
  return (
    <div className="hero-card-media" style={{ '--pos-d': dPos ?? '50% 35%' } as CSSProperties}>
      <picture>
        <source media="(max-width: 1023px)" srcSet={BLANK_GIF} />
        <source media="(min-width: 1024px)" srcSet={d.srcSet} sizes={CARD_SIZES} width={d.width} height={d.height} />
        {/* eslint-disable-next-line jsx-a11y/alt-text -- decorative, the scene copy carries the meaning */}
        <img {...d} />
      </picture>
    </div>
  );
}

type MobileRole = 'primary' | 'secondary' | 'backdrop' | 'hidden';

/**
 * Phone composition: at most two layers survive. The largest mid/front layer
 * leads; a back layer (halo, mist) becomes its backdrop, otherwise the next
 * layer floats small in the corner.
 */
function mobileRoles(layers: HeroLayer[]): Map<string, MobileRole> {
  const roles = new Map<string, MobileRole>();
  const rank = (l: HeroLayer) => ['lg', 'md', 'sm'].indexOf(l.size) + (l.depth === 'back' ? 10 : 0);
  const eligible = layers.filter((l) => !l.hideOnMobile).sort((a, b) => rank(a) - rank(b));
  const [primary, second] = eligible;
  if (primary) roles.set(primary.key, 'primary');
  if (second) roles.set(second.key, second.depth === 'back' ? 'backdrop' : 'secondary');
  layers.forEach((l) => roles.has(l.key) || roles.set(l.key, 'hidden'));
  return roles;
}

/**
 * Floating objects above the photograph. Images are treated as cut-outs
 * (transparent PNG/WebP): no frame, a deep drop shadow and a faint steel rim
 * glow (see `.hero-layer img`). Without an image the generated motif is drawn.
 */
function SceneLayers({ scene, sceneIndex }: { scene: HeroScene; sceneIndex: number }) {
  const roles = mobileRoles(scene.layers);
  return (
    <>
      {scene.layers.map((layer, i) => {
        const role = roles.get(layer.key);
        return (
          <div key={layer.key} className="hero-layer" data-slot={layer.slot} data-depth={layer.depth} data-size={layer.size} data-mobile={role}>
            <div className="hero-float" style={{ '--dur': `${10 + i * 2.5}s`, '--delay': `${-i * 1.7}s` } as CSSProperties}>
              {layer.image?.url ? (
                <Image
                  src={layer.image.url}
                  alt=""
                  width={layer.image.width ?? 800}
                  height={layer.image.height ?? 800}
                  sizes={LAYER_SIZES[layer.size]}
                  loading={sceneIndex === 0 && role !== 'hidden' ? 'eager' : 'lazy'}
                />
              ) : layer.art ? (
                <HeroArtwork motif={layer.art} uid={`h${sceneIndex}-${layer.key}`} />
              ) : null}
            </div>
          </div>
        );
      })}
    </>
  );
}

/** Long headlines (or one very long Icelandic compound) step down a size so they never overflow. */
function headlineLength(text: string): 'short' | 'long' {
  const longest = Math.max(...text.split(/\s+/).map((w) => w.length));
  return text.length > 30 || longest > 13 ? 'long' : 'short';
}

function SceneCopy({ scene, index }: { scene: HeroScene; index: number }) {
  const Heading = index === 0 ? 'h1' : 'p';
  return (
    <>
      {scene.eyebrow ? (
        <p className="eyebrow eyebrow-rule hero-rise mb-6 md:mb-7" style={{ '--i': 0 } as CSSProperties}>
          {scene.eyebrow}
        </p>
      ) : null}
      <Heading id={index === 0 ? 'hero-title' : undefined} className="hero-title font-display text-fg" data-length={headlineLength(scene.headline)}>
        <RevealWords text={scene.headline} />
      </Heading>
      <p className="hero-rise mt-6 max-w-xl text-lg leading-relaxed text-fg-soft md:mt-7 md:text-xl" style={{ '--i': 1 } as CSSProperties}>
        {scene.description}
      </p>
      {scene.primaryCta || scene.secondaryCta ? (
        <div className="hero-rise mt-9 flex flex-wrap gap-3 md:mt-10" style={{ '--i': 2 } as CSSProperties}>
          {scene.primaryCta ? (
            <ButtonLink href={scene.primaryCta.href} size="lg" className="max-xs:flex-1">
              {scene.primaryCta.label}
            </ButtonLink>
          ) : null}
          {scene.secondaryCta ? (
            <ButtonLink href={scene.secondaryCta.href} size="lg" variant="secondary" className="max-xs:flex-1">
              {scene.secondaryCta.label}
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/**
 * Cinematic hero (V3, Midnight Steel). Every scene is rendered on the server –
 * the first scene's headline is the page <h1> – and the client `HeroStage`
 * only switches between them, drives the parallax and pauses motion.
 */
export async function CinematicHero({ hero, locale }: { hero: Hero; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'hero' });
  const scenes = hero.scenes.length ? hero.scenes : [];
  if (scenes.length === 0) return null;
  const visual = normalizeHeroVisual(hero.visual);
  const deck = visual.preset === 'deck';

  const stageScenes: StageScene[] = scenes.map((scene, i) => ({
    key: scene.key,
    lighting: scene.lighting,
    backdrop: (
      <>
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_75%_20%,var(--color-steel),var(--color-ink-950)_70%)]" />
        <SceneBackdrop scene={scene} first={i === 0} deskSizes={deck ? CARD_SIZES : FULL_SIZES} />
      </>
    ),
    card: deck && scene.image?.url ? <SceneCard scene={scene} first={i === 0} /> : null,
    layers: visual.preset === 'minimal' ? null : <SceneLayers scene={scene} sceneIndex={i} />,
    copy: <SceneCopy scene={scene} index={i} />,
  }));

  const poster = hero.video?.poster?.url;
  return (
    <section aria-labelledby="hero-title" className="relative -mt-[var(--header-h)]">
      <HeroStage
        scenes={stageScenes}
        motion={hero.motion}
        visual={visual}
        video={hero.video ? { src: hero.video.src, poster } : undefined}
        labels={{
          pause: t('pause'),
          play: t('play'),
          scenes: t('scenes'),
          scene: scenes.map((s, i) => t('scene', { index: i + 1, total: scenes.length, title: s.headline })),
        }}
      />
    </section>
  );
}

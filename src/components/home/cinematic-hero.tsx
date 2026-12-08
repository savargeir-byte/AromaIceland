import type { CSSProperties } from 'react';
import Image, { getImageProps } from 'next/image';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import type { Hero, HeroLayer, HeroScene, ImageAsset } from '@/lib/content/types';
import { ButtonLink } from '@/components/ui/button';
import { RevealWords } from '@/components/ui/accent-title';
import { HeroArtwork } from '@/components/art/hero-art';
import { HeroStage, type StageScene } from './hero-stage';

const LAYER_SIZES = { sm: '(min-width: 768px) 11rem, 6.5rem', md: '(min-width: 768px) 18rem, 15rem', lg: '(min-width: 768px) 27rem, 15rem' } as const;

const BLANK_GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

const objectPosition = (img: ImageAsset) => (img.hotspot ? `${img.hotspot.x * 100}% ${img.hotspot.y * 100}%` : undefined);

/**
 * Art-directed full-bleed photograph: a portrait crop for phones, the wide
 * frame from 768px. A <picture> lets the browser download exactly ONE of them.
 * The first scene is the LCP candidate (eager + high priority); later scenes
 * load lazily at low priority.
 */
function ScenePicture({ scene, first }: { scene: HeroScene; first: boolean }) {
  const desktop = scene.image;
  if (!desktop?.url) return null;
  const mobile = scene.mobileImage?.url ? scene.mobileImage : desktop;
  const common = {
    alt: '',
    sizes: '100vw',
    quality: 75,
    loading: first ? ('eager' as const) : ('lazy' as const),
    fetchPriority: first ? ('high' as const) : ('low' as const),
  };
  const { props: d } = getImageProps({ ...common, src: desktop.url, width: desktop.width ?? 2400, height: desktop.height ?? 1350 });
  const { props: m } = getImageProps({ ...common, src: mobile.url!, width: mobile.width ?? 1080, height: mobile.height ?? 1440 });
  const dPos = objectPosition(desktop);
  const mPos = objectPosition(mobile);
  // Portrait or square artwork is framed on wide screens rather than cropped (see .hero-photo[data-fit]).
  const portrait = (desktop.width ?? 16) / (desktop.height ?? 9) < 1.3;
  return (
    <div
      className="hero-photo"
      data-fit={portrait ? 'portrait' : undefined}
      style={{ '--pos-d': dPos ?? '50% 50%', '--pos-m': mPos ?? dPos ?? '50% 50%' } as CSSProperties}
    >
      {portrait ? (
        // Same srcset and sizes as the main image, so the browser downloads it once. Phones get a 1px placeholder.
        <picture>
          <source media="(max-width: 767px)" srcSet={BLANK_GIF} />
          <img src={d.src} srcSet={d.srcSet} sizes="62vw" alt="" className="hero-photo-blur" loading={common.loading} />
        </picture>
      ) : null}
      <picture>
        <source media="(min-width: 768px)" srcSet={d.srcSet} sizes={portrait ? '62vw' : '100vw'} width={d.width} height={d.height} />
        <source media="(max-width: 767px)" srcSet={m.srcSet} sizes="100vw" width={m.width} height={m.height} />
        {/* eslint-disable-next-line jsx-a11y/alt-text -- decorative backdrop, alt="" from getImageProps */}
        <img {...d} className="hero-photo-main" data-testid={first ? 'hero-image' : undefined} />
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

function SceneCopy({ scene, index }: { scene: HeroScene; index: number }) {
  const Heading = index === 0 ? 'h1' : 'p';
  return (
    <>
      {scene.eyebrow ? (
        <p className="eyebrow eyebrow-rule hero-rise mb-6 md:mb-7" style={{ '--i': 0 } as CSSProperties}>
          {scene.eyebrow}
        </p>
      ) : null}
      <Heading
        id={index === 0 ? 'hero-title' : undefined}
        className={`font-display text-fg [text-shadow:0_4px_40px_rgb(0_0_0/0.45)] ${scene.headline.length > 30 ? 'text-display-xl' : 'text-display-2xl'}`}
      >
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

  const stageScenes: StageScene[] = scenes.map((scene, i) => ({
    key: scene.key,
    lighting: scene.lighting,
    backdrop: (
      <>
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_75%_20%,var(--color-steel),var(--color-ink-950)_70%)]" />
        <ScenePicture scene={scene} first={i === 0} />
      </>
    ),
    layers: <SceneLayers scene={scene} sceneIndex={i} />,
    copy: <SceneCopy scene={scene} index={i} />,
  }));

  const poster = hero.video?.poster?.url;
  return (
    <section aria-labelledby="hero-title" className="relative -mt-[var(--header-h)]">
      <HeroStage
        scenes={stageScenes}
        motion={hero.motion}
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

import type { CSSProperties } from 'react';
import { getImageProps } from 'next/image';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import type { Hero, HeroLayer, HeroScene } from '@/lib/content/types';
import { ButtonLink } from '@/components/ui/button';
import { RevealWords } from '@/components/ui/accent-title';
import { HeroArtwork } from '@/components/art/hero-art';
import { HeroStage, type StageScene } from './hero-stage';

const LAYER_SIZES = { sm: '180px', md: '300px', lg: '(min-width: 768px) 30vw, 70vw' } as const;

/** Art-directed full-bleed photograph (separate portrait crop for phones). */
function ScenePicture({ scene, priority }: { scene: HeroScene; priority: boolean }) {
  const desktop = scene.image;
  if (!desktop?.url) return null;
  const mobile = scene.mobileImage?.url ? scene.mobileImage : desktop;
  const common = { alt: '', sizes: '100vw', priority } as const;
  const { props: d } = getImageProps({ ...common, src: desktop.url, width: desktop.width ?? 2400, height: desktop.height ?? 1350, quality: 75 });
  const { props: m } = getImageProps({ ...common, src: mobile.url!, width: mobile.width ?? 1080, height: mobile.height ?? 1600, quality: 75 });
  const pos = desktop.hotspot ? `${desktop.hotspot.x * 100}% ${desktop.hotspot.y * 100}%` : undefined;
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={d.srcSet} sizes="100vw" />
      <source media="(max-width: 767px)" srcSet={m.srcSet} sizes="100vw" />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- decorative backdrop, alt="" from getImageProps */}
      <img {...d} className="absolute inset-0 h-full w-full object-cover opacity-80" style={pos ? { objectPosition: pos } : undefined} />
    </picture>
  );
}

type MobileRole = 'primary' | 'secondary' | 'backdrop' | 'hidden';

/**
 * Phone composition: at most two layers survive. The largest mid/front layer
 * leads; a back layer (halo, smoke) becomes its backdrop, otherwise the next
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
function SceneLayers({ scene, sceneIndex }: { scene: HeroScene; sceneIndex: number }) {
  const roles = mobileRoles(scene.layers);
  return (
    <>
      {scene.layers.map((layer, i) => (
        <div
          key={layer.key}
          className="hero-layer"
          data-slot={layer.slot}
          data-depth={layer.depth}
          data-size={layer.size}
          data-mobile={roles.get(layer.key)}
        >
          <div className="hero-float" style={{ '--dur': `${9 + i * 2.5}s`, '--delay': `${-i * 1.7}s` } as CSSProperties}>
            {layer.image?.url ? (
              <div className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem] border border-white/15 shadow-[0_40px_80px_-30px_rgb(4_2_9/0.9)]">
                <Image src={layer.image.url} alt="" fill sizes={LAYER_SIZES[layer.size]} className="object-cover" priority={sceneIndex === 0 && i < 2} />
              </div>
            ) : layer.art ? (
              <HeroArtwork motif={layer.art} uid={`h${sceneIndex}-${layer.key}`} />
            ) : null}
          </div>
        </div>
      ))}
    </>
  );
}

function SceneCopy({ scene, index }: { scene: HeroScene; index: number }) {
  const Heading = index === 0 ? 'h1' : 'p';
  return (
    <>
      {scene.eyebrow ? (
        <p className="eyebrow eyebrow-rule hero-rise mb-7" style={{ '--i': 0 } as CSSProperties}>
          {scene.eyebrow}
        </p>
      ) : null}
      <Heading id={index === 0 ? 'hero-title' : undefined} className={`font-display font-normal text-fg ${scene.headline.length > 30 ? 'text-display-xl' : 'text-display-2xl'}`}>
        <RevealWords text={scene.headline} />
      </Heading>
      <p className="hero-rise mt-7 max-w-xl text-lg leading-relaxed text-fg-muted md:text-xl" style={{ '--i': 1 } as CSSProperties}>
        {scene.description}
      </p>
      {scene.primaryCta || scene.secondaryCta ? (
        <div className="hero-rise mt-10 flex flex-wrap gap-3" style={{ '--i': 2 } as CSSProperties}>
          {scene.primaryCta ? (
            <ButtonLink href={scene.primaryCta.href} size="lg">
              {scene.primaryCta.label}
            </ButtonLink>
          ) : null}
          {scene.secondaryCta ? (
            <ButtonLink href={scene.secondaryCta.href} size="lg" variant="secondary">
              {scene.secondaryCta.label}
            </ButtonLink>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

/**
 * Cinematic floating hero (P02). Every scene is rendered on the server – the
 * first scene's headline is the page <h1> and the LCP element – and the client
 * `HeroStage` only switches between them.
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
        <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_75%_20%,var(--color-ink-800),var(--color-ink-950)_70%)]" />
        <ScenePicture scene={scene} priority={i === 0} />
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

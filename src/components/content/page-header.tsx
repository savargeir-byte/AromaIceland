import type { ReactNode } from 'react';
import type { Locale } from '@/i18n/routing';
import type { HeroArt, PageHero } from '@/lib/content/types';
import { Breadcrumbs, type Crumb } from '@/components/ui/breadcrumbs';
import { AccentTitle } from '@/components/ui/accent-title';
import { HeroArtwork } from '@/components/art/hero-art';
import { ArtDirectedImage } from '@/components/ui/art-directed-image';
import { cn } from '@/lib/cn';
import { LandscapeArt } from './landscape-art';

/**
 * Inner-page header.
 *
 *  - With a `hero` photograph (content, delivery and category pages): a
 *    cinematic, full-bleed photographic header. The photo fills the frame,
 *    pushes in once on load and drifts with scroll; a steel scrim from the
 *    left keeps the title on dark ground (≥ 4.5:1), light shafts sweep
 *    slowly across, and a silver rule draws in under the title. Phones get
 *    their own composition: a tall cover photo with the title rising over
 *    its lower third.
 *  - `landscape` (content pages without an authorized photo yet, e.g. legal
 *    drafts): the same header over a drawn Icelandic landscape – no
 *    photograph is invented.
 *  - Otherwise (bag, search, catalog index): the compact steel header with a
 *    quiet piece of floating art.
 */
export function PageHeader({
  locale,
  crumbs,
  eyebrow,
  title,
  intro,
  art = 'halo',
  hero,
  landscape = false,
  children,
}: {
  locale: Locale;
  crumbs: Crumb[];
  eyebrow?: string;
  title: string;
  intro?: string;
  art?: HeroArt;
  hero?: PageHero;
  landscape?: boolean;
  children?: ReactNode;
}) {
  const photo = hero?.image.url ? hero : undefined;
  const cinematic = Boolean(photo) || landscape;
  return (
    <div
      className={cn('relative isolate -mt-[var(--header-h)] overflow-hidden pt-[var(--header-h)]', cinematic && 'page-hero', landscape && !photo && 'page-hero--art')}
      data-lighting="steel"
      data-page-hero={photo ? '' : undefined}
    >
      {photo ? (
        <div className="page-hero-media" data-testid="page-hero-image">
          <div className="page-hero-zoom">
            <ArtDirectedImage image={photo.image} mobileImage={photo.mobileImage} sizes="(min-width: 768px) 78vw, 100vw" priority />
          </div>
          <div aria-hidden className="page-hero-light" />
        </div>
      ) : landscape ? (
        <div aria-hidden className="page-hero-media">
          <div className="page-hero-zoom">
            <LandscapeArt uid="ph-land" className="absolute inset-0 size-full" />
          </div>
        </div>
      ) : null}
      {cinematic ? (
        <>
          <div aria-hidden className="page-hero-scrim" />
          <div aria-hidden className="light-shafts page-hero-shafts" />
        </>
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(60%_90%_at_80%_0%,var(--l1),transparent_70%),radial-gradient(50%_80%_at_0%_100%,rgb(16_38_63/0.7),transparent_70%),linear-gradient(180deg,var(--color-ink-950),transparent)] opacity-80"
        />
      )}
      <div aria-hidden className="grain absolute inset-0 -z-10" />
      {cinematic ? null : (
        <div aria-hidden className="pointer-events-none absolute -right-[4%] top-1/2 -z-10 hidden w-[min(30rem,34vw)] -translate-y-[42%] opacity-75 lg:block">
          <div className="ambient-float">
            <HeroArtwork motif={art} uid={`ph-${art}`} />
          </div>
        </div>
      )}
      <div aria-hidden className="rule-glow absolute inset-x-0 bottom-0 opacity-70" />
      <div className={cn('container-page relative pb-12 pt-8 md:pb-16 md:pt-12', cinematic && 'page-hero-body')}>
        <Breadcrumbs locale={locale} items={crumbs} />
        <div className={cn('mt-10 max-w-3xl motion-safe:animate-fade-up md:mt-12', cinematic && 'page-hero-text')}>
          {eyebrow ? <p className="eyebrow eyebrow-rule mb-5">{eyebrow}</p> : null}
          <h1 className={cn('font-display text-fg', cinematic ? 'page-hero-title' : 'text-display-xl')}>
            <AccentTitle text={title} />
          </h1>
          {cinematic ? <div aria-hidden className="page-hero-rule" /> : null}
          {intro ? <p className="mt-6 max-w-2xl text-lg leading-relaxed text-fg-soft md:text-xl">{intro}</p> : null}
          {children}
        </div>
      </div>
    </div>
  );
}

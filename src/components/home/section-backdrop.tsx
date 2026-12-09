import type { CSSProperties } from 'react';
import type { HomeSection, SectionVisual } from '@/lib/content/types';
import { intensityFactor, normalizeSectionVisual, resolveSectionBackground } from '@/lib/content/presets';
import { ArtDirectedImage } from '@/components/ui/art-directed-image';

/**
 * The owner-chosen look of a home section (Studio: Útlit → Útlitssnið,
 * Hreyfing, Bakgrunnur) as data attributes + a motion multiplier. CSS in
 * globals.css (WOW polish block) reads them; reduced motion always wins.
 */
export function sectionVisual(section: HomeSection) {
  const visual = normalizeSectionVisual(section.visual);
  const background = resolveSectionBackground(section.type, visual.background, Boolean(section.image?.url));
  return {
    visual,
    background,
    attrs: {
      'data-visual': visual.preset,
      'data-intensity': visual.intensity,
      'data-bg': background,
    } as Record<`data-${string}`, string>,
    style: { '--motion-k': intensityFactor(visual.intensity) } as CSSProperties,
  };
}

/**
 * Light and texture behind a section. Decorative only (aria-hidden); every
 * treatment keeps text contrast ≥ 4.5:1 because copy always sits on the
 * darkened ink ground or a scrim, never on the raw photograph.
 */
export function SectionBackdrop({
  section,
  background,
}: {
  section: HomeSection;
  background: Exclude<SectionVisual['background'], 'auto'>;
}) {
  switch (background) {
    case 'steel':
      return <div aria-hidden className="sb sb-steel" />;
    case 'aurora':
      return (
        <div aria-hidden className="sb sb-aurora">
          <div className="sb-aurora-band" />
        </div>
      );
    case 'shafts':
      return (
        <div aria-hidden className="sb">
          <div className="light-shafts" />
        </div>
      );
    case 'grain':
      return (
        <div aria-hidden className="sb sb-grain">
          <div className="grain absolute inset-0" />
        </div>
      );
    case 'photo':
      if (!section.image?.url) return null;
      return (
        <div aria-hidden className="sb sb-photo">
          <div className="sb-photo-media">
            <ArtDirectedImage image={section.image} mobileImage={section.mobileImage} sizes="100vw" decorative />
          </div>
          <div className="sb-photo-scrim" />
          <div className="light-shafts" />
        </div>
      );
    default:
      return null;
  }
}

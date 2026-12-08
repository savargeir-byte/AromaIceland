import type { ReactNode } from 'react';
import type { Locale } from '@/i18n/routing';
import type { HeroArt } from '@/lib/content/types';
import { Breadcrumbs, type Crumb } from '@/components/ui/breadcrumbs';
import { AccentTitle } from '@/components/ui/accent-title';
import { HeroArtwork } from '@/components/art/hero-art';

/**
 * Inner-page header: the same atmospheric purple light as the homepage, a
 * large editorial serif title with an italic accent and a quiet piece of
 * floating art on wide screens.
 */
export function PageHeader({
  locale,
  crumbs,
  eyebrow,
  title,
  intro,
  art = 'halo',
  children,
}: {
  locale: Locale;
  crumbs: Crumb[];
  eyebrow?: string;
  title: string;
  intro?: string;
  art?: HeroArt;
  children?: ReactNode;
}) {
  return (
    <div className="relative isolate -mt-[var(--header-h)] overflow-hidden border-b border-line pt-[var(--header-h)]" data-lighting="amethyst">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_90%_at_80%_0%,var(--l1),transparent_70%),radial-gradient(50%_80%_at_0%_100%,rgb(88_28_135/0.25),transparent_70%)] opacity-70" />
      <div aria-hidden className="grain absolute inset-0 -z-10" />
      <div aria-hidden className="pointer-events-none absolute -right-[4%] top-1/2 -z-10 hidden w-[min(30rem,34vw)] -translate-y-[42%] opacity-75 lg:block">
        <div className="ambient-float">
          <HeroArtwork motif={art} uid={`ph-${art}`} />
        </div>
      </div>
      <div className="container-page relative pb-14 pt-10 md:pb-20 md:pt-14">
        <Breadcrumbs locale={locale} items={crumbs} />
        <div className="mt-12 max-w-3xl motion-safe:animate-fade-up">
          {eyebrow ? <p className="eyebrow eyebrow-rule mb-5">{eyebrow}</p> : null}
          <h1 className="font-display text-display-xl text-fg">
            <AccentTitle text={title} />
          </h1>
          {intro ? <p className="mt-6 max-w-2xl text-lg leading-relaxed text-fg-muted md:text-xl">{intro}</p> : null}
          {children}
        </div>
      </div>
    </div>
  );
}

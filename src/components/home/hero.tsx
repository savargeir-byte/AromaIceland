import { getImageProps } from 'next/image';
import type { Hero as HeroData } from '@/lib/content/types';
import { ButtonLink } from '@/components/ui/button';
import { Art } from '@/components/ui/art';

/** Art-directed hero image: separate desktop and mobile crops, preloaded (above the fold). */
function HeroPicture({ hero }: { hero: HeroData }) {
  const desktop = hero.image;
  if (!desktop?.url) return null;
  const mobile = hero.mobileImage?.url ? hero.mobileImage : desktop;
  const common = { alt: desktop.alt, sizes: '100vw', priority: true } as const;
  const { props: d } = getImageProps({ ...common, src: desktop.url, width: desktop.width ?? 2400, height: desktop.height ?? 1350, quality: 75 });
  const { props: m } = getImageProps({ ...common, src: mobile!.url!, width: mobile!.width ?? 1080, height: mobile!.height ?? 1600, quality: 75 });
  return (
    <picture>
      <source media="(min-width: 768px)" srcSet={d.srcSet} sizes="100vw" />
      <source media="(max-width: 767px)" srcSet={m.srcSet} sizes="100vw" />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- alt comes from getImageProps */}
      <img {...d} className="absolute inset-0 h-full w-full object-cover" />
    </picture>
  );
}

export function Hero({ hero }: { hero: HeroData }) {
  return (
    <section className="relative isolate -mt-[var(--header-h)] flex min-h-[min(54rem,92svh)] items-end overflow-hidden" aria-labelledby="hero-title">
      <div aria-hidden={!hero.image?.url} className="absolute inset-0 -z-10">
        {hero.image?.url ? (
          <HeroPicture hero={hero} />
        ) : (
          <div className="absolute inset-0 scale-110">
            <Art seed={11} hue={272} motif="aurora" decorative />
          </div>
        )}
        <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_70%_25%,rgb(168_85_247/0.22),transparent_70%)]" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/55 to-ink-900/20" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-900/85 via-ink-900/30 to-transparent lg:via-ink-900/10" />
        {!hero.image?.url ? (
          <div className="absolute bottom-[4%] right-[3%] hidden h-[80%] w-[44%] [mask-image:linear-gradient(to_bottom,black_78%,transparent)] lg:block xl:right-[6%]">
            <div className="absolute bottom-[8%] left-1/2 h-[42%] w-[90%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(168_85_247/0.38),transparent)] blur-2xl" />
            <div className="absolute bottom-0 left-[4%] h-full w-[62%] brightness-[1.35] saturate-[1.15]">
              <Art seed={23} hue={270} motif="vessel" bare decorative />
            </div>
            <div className="absolute bottom-0 right-[2%] h-[62%] w-[42%] brightness-[1.3]">
              <Art seed={41} hue={288} motif="candle" bare decorative />
            </div>
          </div>
        ) : null}
      </div>
      <div className="container-page pb-16 pt-[calc(var(--header-h)+6rem)] md:pb-24">
        <div className="max-w-3xl motion-safe:animate-fade-up">
          {hero.eyebrow ? <p className="eyebrow mb-6">{hero.eyebrow}</p> : null}
          <h1 id="hero-title" className="font-display text-display-xl font-medium text-fg">
            {hero.headline}
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-fg-muted">{hero.description}</p>
          {hero.primaryCta || hero.secondaryCta ? (
            <div className="mt-10 flex flex-wrap gap-3">
              {hero.primaryCta ? (
                <ButtonLink href={hero.primaryCta.href} size="lg">
                  {hero.primaryCta.label}
                </ButtonLink>
              ) : null}
              {hero.secondaryCta ? (
                <ButtonLink href={hero.secondaryCta.href} size="lg" variant="secondary">
                  {hero.secondaryCta.label}
                </ButtonLink>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

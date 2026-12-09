import type { ComponentType, SVGProps } from 'react';
import { Clock, LockKeyhole, Mail, MapPin, MessageCircle, MoonStar, Package, ShieldCheck, Store, Truck } from 'lucide-react';
import type { InfoCardIcon, PageSection } from '@/lib/content/types';
import { AccentTitle } from '@/components/ui/accent-title';
import { ArtDirectedImage } from '@/components/ui/art-directed-image';
import { ButtonLink } from '@/components/ui/button';
import { ContentImage } from '@/components/ui/content-image';
import { LoopVideo } from '@/components/ui/loop-video';
import { Reveal } from '@/components/ui/reveal';
import { BentoTilt } from '@/components/home/bento-tilt';
import { cn } from '@/lib/cn';

const ICONS: Record<InfoCardIcon, ComponentType<SVGProps<SVGSVGElement>>> = {
  clock: Clock,
  moon: MoonStar,
  store: Store,
  locker: LockKeyhole,
  truck: Truck,
  shield: ShieldCheck,
  package: Package,
  mail: Mail,
  chat: MessageCircle,
  map: MapPin,
};

function Heading({ s, id, className }: { s: PageSection; id: string; className?: string }) {
  if (!s.title && !s.eyebrow) return null;
  return (
    <div className={className}>
      {s.eyebrow ? <p className="eyebrow eyebrow-rule mb-5">{s.eyebrow}</p> : null}
      {s.title ? (
        <h2 id={id} className="font-display text-display-lg text-fg">
          <AccentTitle text={s.title} />
        </h2>
      ) : null}
    </div>
  );
}

function Body({ s, className }: { s: PageSection; className?: string }) {
  if (!s.body?.length) return null;
  return (
    <div className={cn('space-y-5 text-lg leading-relaxed text-fg-muted', className)}>
      {s.body.map((p, i) => (
        <p key={i}>{p}</p>
      ))}
    </div>
  );
}

/** Media frame with the steel-lit edge, sheen and 3D tilt of the bento tiles. */
function Frame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('tilt-card relative overflow-hidden rounded-[var(--radius-tile)] border border-line-strong', className)}>
      {children}
      <div aria-hidden className="tilt-light" />
      <div aria-hidden className="grain absolute inset-0" />
    </div>
  );
}

function ImageFeature({ s, id }: { s: PageSection; id: string }) {
  const left = s.mediaSide === 'left';
  return (
    <section aria-labelledby={s.title ? id : undefined} data-page-section={s.type} data-tilt-group className="relative py-10 md:py-14 xl:py-16">
      <BentoTilt card=".tilt-card" />
      <div className="container-page grid items-center gap-10 md:grid-cols-2 lg:gap-20">
        <Reveal index={0} className={cn(left && 'md:order-2')}>
          <Heading s={s} id={id} />
          <Body s={s} className="mt-7" />
          {s.cta ? (
            <ButtonLink href={s.cta.href} variant={s.cta.variant === 'primary' ? 'primary' : 'secondary'} size="lg" className="mt-10">
              {s.cta.label}
            </ButtonLink>
          ) : null}
        </Reveal>
        {s.image ? (
          <Reveal index={1} className={cn(left && 'md:order-1')}>
            <Frame className="aspect-[4/5] md:aspect-[5/6]">
              <div className="photo-drift absolute inset-0">
                <ArtDirectedImage image={s.image} mobileImage={s.mobileImage} sizes="(min-width: 768px) 45vw, 100vw" />
              </div>
            </Frame>
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}

/** Animated dashed route with a travelling light, drawn behind the cards on wide screens. */
function Route() {
  return (
    <svg aria-hidden viewBox="0 0 1200 220" preserveAspectRatio="none" className="route-line pointer-events-none absolute inset-x-0 top-10 -z-10 hidden h-56 w-full lg:block">
      <defs>
        <linearGradient id="route-g" x1="0" x2="1">
          <stop offset="0" stopColor="rgb(143 184 222 / 0)" />
          <stop offset="0.2" stopColor="rgb(143 184 222 / 0.55)" />
          <stop offset="0.8" stopColor="rgb(143 184 222 / 0.55)" />
          <stop offset="1" stopColor="rgb(143 184 222 / 0)" />
        </linearGradient>
      </defs>
      <path id="route-path" d="M0 150 C 200 40, 380 200, 600 110 S 1000 30, 1200 120" fill="none" stroke="url(#route-g)" strokeWidth="1.5" strokeDasharray="6 10" className="route-dash" />
      <circle r="4" fill="rgb(160 196 230)" className="route-dot">
        <animateMotion dur="9s" repeatCount="indefinite" rotate="auto">
          <mpath href="#route-path" />
        </animateMotion>
      </circle>
    </svg>
  );
}

function InfoCards({ s, id }: { s: PageSection; id: string }) {
  const cards = s.cards ?? [];
  return (
    <section aria-labelledby={s.title ? id : undefined} data-page-section={s.type} data-tilt-group className="section-raised relative isolate overflow-x-clip py-12 md:py-20">
      <BentoTilt card=".tilt-card" />
      <div aria-hidden className="rule-glow absolute inset-x-0 top-0" />
      <div aria-hidden className="steel-sweep absolute inset-0 -z-10" />
      <div className="container-page relative">
        <Reveal index={0} className="max-w-3xl">
          <Heading s={s} id={id} />
          <Body s={s} className="mt-6" />
        </Reveal>
        {s.decoration === 'route' ? <Route /> : null}
        <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {cards.map((c, i) => {
            const Icon = ICONS[c.icon];
            return (
              <Reveal as="li" key={c.key} index={i} data-card={c.key}>
                <div className="tilt-card info-card relative flex h-full flex-col overflow-hidden rounded-[var(--radius-tile)] border border-line bg-ink-900/90 p-7 md:p-8">
                  {c.image ? (
                    <div className="relative -mx-7 -mt-7 mb-6 aspect-[16/9] overflow-hidden md:-mx-8 md:-mt-8">
                      <ContentImage image={c.image} decorative sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw" />
                    </div>
                  ) : null}
                  <span className="info-card-icon inline-flex size-12 items-center justify-center rounded-2xl border border-line-strong bg-ink-800 text-accent-soft">
                    <Icon aria-hidden className="size-6" strokeWidth={1.4} />
                  </span>
                  <h3 className="mt-6 font-display text-2xl text-fg">{c.title}</h3>
                  <p className="mt-3 flex-1 leading-relaxed text-fg-muted">{c.text}</p>
                  {c.highlight ? (
                    <p className="mt-6 inline-flex self-start rounded-full border border-accent-strong/40 bg-accent-strong/10 px-4 py-1.5 text-sm font-semibold text-fg">
                      {c.highlight}
                    </p>
                  ) : null}
                  <div aria-hidden className="tilt-light" />
                </div>
              </Reveal>
            );
          })}
        </ul>
        {s.note ? <p className="mt-10 max-w-3xl text-sm leading-relaxed text-fg-subtle">{s.note}</p> : null}
      </div>
    </section>
  );
}

function ImageBand({ s, id }: { s: PageSection; id: string }) {
  if (!s.image) return null;
  const hasText = Boolean(s.title || s.body?.length);
  return (
    <section aria-labelledby={s.title ? id : undefined} data-page-section={s.type} className="image-band relative isolate overflow-hidden">
      <div className="image-band-media absolute -z-10">
        <ArtDirectedImage image={s.image} mobileImage={s.mobileImage} sizes="100vw" decorative={hasText} />
      </div>
      <div aria-hidden className="image-band-scrim absolute inset-0 -z-10" />
      <div aria-hidden className="steel-sweep absolute inset-0 -z-10 opacity-70" />
      <div className="container-page flex min-h-[26rem] flex-col justify-end py-14 md:min-h-[38rem] md:py-20">
        {hasText ? (
          <Reveal index={0} className="max-w-2xl">
            <Heading s={s} id={id} />
            <Body s={s} className="mt-5 text-fg-soft" />
            {s.cta ? (
              <ButtonLink href={s.cta.href} size="lg" className="mt-8">
                {s.cta.label}
              </ButtonLink>
            ) : null}
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}

function AnimatedMedia({ s, id }: { s: PageSection; id: string }) {
  if (!s.media) return null;
  const left = s.mediaSide === 'left';
  const { poster } = s.media;
  const ratio = s.media.width && s.media.height ? `${s.media.width} / ${s.media.height}` : '3 / 2';
  return (
    <section aria-labelledby={s.title ? id : undefined} data-page-section={s.type} data-tilt-group className="relative py-10 md:py-14 xl:py-16">
      <BentoTilt card=".tilt-card" />
      <div className="container-page grid items-center gap-10 md:grid-cols-[1.1fr_1fr] lg:gap-20">
        <Reveal index={1} className={cn(!left && 'md:order-2')}>
          <Frame className="bg-ink-800 shadow-[0_50px_100px_-50px_rgb(91_141_184/0.45),0_30px_60px_-30px_rgb(0_0_0/0.9)]">
            <div className="relative" style={{ aspectRatio: ratio }}>
              <ContentImage image={poster} sizes="(min-width: 768px) 50vw, 100vw" />
              {s.media.src ? <LoopVideo src={s.media.src} className="loop-video absolute inset-0 size-full object-cover" /> : null}
            </div>
          </Frame>
        </Reveal>
        <Reveal index={0} className={cn(!left && 'md:order-1')}>
          <Heading s={s} id={id} />
          <Body s={s} className="mt-7" />
        </Reveal>
      </div>
    </section>
  );
}

function Gallery({ s, id }: { s: PageSection; id: string }) {
  const images = s.images ?? [];
  return (
    <section aria-labelledby={s.title ? id : undefined} data-page-section={s.type} data-tilt-group className="relative py-10 md:py-14 xl:py-16">
      <BentoTilt card=".tilt-card" />
      <div className="container-page">
        <Reveal index={0} className="max-w-3xl">
          <Heading s={s} id={id} />
        </Reveal>
        <ul className="page-gallery mt-10" data-count={images.length}>
          {images.map((img, i) => (
            <Reveal as="li" key={`${img.url ?? i}-${i}`} index={i}>
              <Frame className="h-full">
                <div className="photo-drift absolute inset-0">
                  <ContentImage image={img} sizes={i === 0 ? '(min-width: 768px) 60vw, 100vw' : '(min-width: 768px) 30vw, 50vw'} />
                </div>
              </Frame>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Visual sections of a content page (Studio: Síður → Myndir og hlutar). */
export function PageSections({ sections }: { sections: PageSection[] }) {
  return (
    <div className="page-sections">
      {sections.map((s) => {
        const id = `ps-${s.key}-title`;
        switch (s.type) {
          case 'imageFeature':
            return <ImageFeature key={s.key} s={s} id={id} />;
          case 'infoCards':
            return <InfoCards key={s.key} s={s} id={id} />;
          case 'imageBand':
            return <ImageBand key={s.key} s={s} id={id} />;
          case 'animatedMedia':
            return <AnimatedMedia key={s.key} s={s} id={id} />;
          case 'gallery':
            return <Gallery key={s.key} s={s} id={id} />;
          default:
            return null;
        }
      })}
    </div>
  );
}

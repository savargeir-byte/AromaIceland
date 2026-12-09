import type { ReactNode } from 'react';
import { ArrowRight, Globe2, Megaphone, PackageCheck, ShieldCheck, UserCheck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import type { Announcement, Category, FaqItem, HomeSection, HomeSectionType, Product, SectionLayout, SiteSettings } from '@/lib/content/types';
import { ButtonLink } from '@/components/ui/button';
import { SectionHeading } from '@/components/ui/section-heading';
import { AccentTitle } from '@/components/ui/accent-title';
import { ContentImage } from '@/components/ui/content-image';
import { ArtDirectedImage } from '@/components/ui/art-directed-image';
import { ProductCard } from '@/components/catalog/product-card';
import { CategoryCard } from '@/components/catalog/category-card';
import { FaqList } from '@/components/content/faq-list';
import { HeroArtwork, ArtBackdrop } from '@/components/art/hero-art';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { isOnSale } from '@/lib/catalog';
import { BentoSection } from './bento';
import { BentoTilt } from './bento-tilt';
import { Reveal } from '@/components/ui/reveal';
import { SectionBackdrop, sectionVisual } from './section-backdrop';

export interface HomeData {
  products: Product[];
  categories: Category[];
  faqs: FaqItem[];
  announcements: Announcement[];
  settings: SiteSettings;
}

/** Layouts each section type supports; the first is its default. Unknown values fall back. */
const LAYOUTS: Record<HomeSectionType, SectionLayout[]> = {
  bento: ['bento'],
  featuredCategories: ['editorial', 'bento'],
  featuredProducts: ['editorial', 'rail'],
  newArrivals: ['rail', 'editorial'],
  offers: ['rail', 'editorial'],
  announcements: ['spotlight'],
  about: ['split', 'centered'],
  customerService: ['editorial', 'centered'],
  delivery: ['spotlight', 'split'],
  faq: ['split', 'centered'],
  contact: ['centered', 'split'],
  imageBand: ['centered'],
};

export function resolveLayout(type: HomeSectionType, layout: SectionLayout | undefined): SectionLayout {
  const allowed = LAYOUTS[type];
  return layout && allowed.includes(layout) ? layout : allowed[0]!;
}

function SectionLink({ section }: { section: HomeSection }) {
  if (!section.cta) return null;
  return (
    <Link
      href={section.cta.href}
      className="group inline-flex min-h-11 items-center gap-3 rounded-full text-sm font-semibold text-fg-soft transition-colors hover:text-fg"
    >
      {section.cta.label}
      <span className="inline-flex size-9 items-center justify-center rounded-full border border-line-strong transition-[background-color,color,border-color,box-shadow] duration-500 group-hover:border-accent-strong group-hover:bg-accent-strong group-hover:text-white group-hover:shadow-[0_0_20px_-4px_rgb(91_141_184/0.8)]">
        <ArrowRight aria-hidden className="size-4" />
      </span>
    </Link>
  );
}

function Wrap({
  id,
  children,
  section,
  tone = 'plain',
  className,
}: {
  id: string;
  children: ReactNode;
  section: HomeSection;
  tone?: 'plain' | 'raised';
  className?: string;
}) {
  const look = sectionVisual(section);
  return (
    <section
      aria-labelledby={`${id}-title`}
      data-section={id}
      data-lighting={section.lighting ?? 'steel'}
      className={cn('home-section relative isolate py-10 md:py-14 xl:py-16', tone === 'raised' && 'section-raised py-14 md:py-20 xl:py-24', className)}
      {...look.attrs}
      style={look.style}
    >
      {tone === 'raised' ? (
        <>
          <div aria-hidden className="deco rule-glow absolute inset-x-0 top-0" />
          <div aria-hidden className="deco absolute inset-0 -z-10 bg-[radial-gradient(50%_60%_at_85%_0%,var(--l3),transparent_70%)] opacity-60" />
        </>
      ) : null}
      {/* The raised tone already carries the steel light; other treatments layer on top. */}
      {tone === 'raised' && look.background === 'steel' ? null : <SectionBackdrop section={section} background={look.background} />}
      {children}
    </section>
  );
}

/** Image or generated art inside a lit frame (about / delivery / contact). */
function ArtPanel({
  section,
  uid,
  className,
  art = 'flacon',
}: {
  section: HomeSection;
  uid: string;
  className?: string;
  art?: NonNullable<HomeSection['art']>;
}) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-[var(--radius-tile)] border border-line-strong shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_50px_100px_-50px_rgb(91_141_184/0.4),0_30px_60px_-30px_rgb(0_0_0/0.9)]',
        className,
      )}
    >
      <ArtBackdrop />
      {section.image?.url ? (
        <ContentImage image={section.image} sizes="(min-width: 1024px) 45vw, 100vw" />
      ) : (
        <div aria-hidden className="absolute inset-0 flex items-center justify-center">
          <div className="ambient-float w-[64%]">
            <HeroArtwork motif={section.art ?? art} uid={uid} />
          </div>
        </div>
      )}
      <div aria-hidden className="grain absolute inset-0" />
    </div>
  );
}

function ProductsSection({ s, id, list, layout }: { s: HomeSection; id: string; list: Product[]; layout: SectionLayout }) {
  if (layout === 'rail') {
    return (
      <Wrap id={id} section={s} tone={s.type === 'newArrivals' ? 'raised' : 'plain'} className="overflow-hidden">
        <div className="container-page">
          <SectionHeading id={`${id}-title`} eyebrow={s.eyebrow} title={s.title} intro={s.intro} action={<SectionLink section={s} />} />
        </div>
        <ul className="rail mt-8 md:mt-10" aria-label={s.title}>
          {list.map((p, i) => (
            <Reveal as="li" key={p.id} index={i % 4}>
              <ProductCard product={p} sizes="(min-width: 1024px) 26vw, (min-width: 640px) 40vw, 72vw" />
            </Reveal>
          ))}
        </ul>
      </Wrap>
    );
  }
  // Editorial: one hero product, the rest in a tighter grid beside it.
  const [lead, ...rest] = list;
  return (
    <Wrap id={id} section={s} tone={s.type === 'newArrivals' ? 'raised' : 'plain'}>
      <div className="container-page">
        <SectionHeading id={`${id}-title`} eyebrow={s.eyebrow} title={s.title} intro={s.intro} action={<SectionLink section={s} />} />
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:mt-12 lg:grid-cols-4 lg:gap-6">
          {lead ? (
            <Reveal as="li" className="col-span-2 lg:row-span-2" index={0}>
              <ProductCard product={lead} size="lg" sizes="(min-width: 1024px) 45vw, 100vw" />
            </Reveal>
          ) : null}
          {rest.slice(0, 4).map((p, i) => (
            <Reveal as="li" key={p.id} index={i + 1}>
              <ProductCard product={p} />
            </Reveal>
          ))}
        </ul>
      </div>
    </Wrap>
  );
}

export async function HomeSections({ sections, data, locale }: { sections: HomeSection[]; data: HomeData; locale: Locale }) {
  const t = await getTranslations({ locale });
  const visible = sections.filter((s) => s.visible);
  const shown = new Set<string>();

  return (
    <>
      {visible.map((s) => {
        const id = `home-${s.key}`;
        const layout = resolveLayout(s.type, s.layout);
        switch (s.type) {
          case 'bento':
            return <BentoSection key={s.key} section={s} id={id} />;

          case 'featuredCategories': {
            const cats = data.categories.filter((c) => c.featured).slice(0, s.limit ?? 4);
            if (cats.length === 0) return null;
            return (
              <Wrap key={s.key} id={id} section={s}>
                <div className="container-page">
                  <SectionHeading id={`${id}-title`} eyebrow={s.eyebrow} title={s.title} intro={s.intro} action={<SectionLink section={s} />} />
                  <ul className={cn('mt-8 grid gap-4 sm:gap-6 md:mt-12', cats.length > 2 ? 'grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2')}>
                    {cats.map((c, i) => (
                      <Reveal as="li" key={c.id} index={i}>
                        <CategoryCard category={c} />
                      </Reveal>
                    ))}
                  </ul>
                </div>
              </Wrap>
            );
          }

          case 'featuredProducts':
          case 'newArrivals':
          case 'offers': {
            // Never repeat a product that an earlier section already showed.
            const pool =
              s.type === 'featuredProducts'
                ? data.products.filter((p) => p.featured)
                : s.type === 'offers'
                  ? data.products.filter(isOnSale)
                  : [...data.products].filter((p) => p.isNew).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
            const list = pool.filter((p) => !shown.has(p.id)).slice(0, s.limit ?? 4);
            if (list.length === 0) return null;
            list.forEach((p) => shown.add(p.id));
            return <ProductsSection key={s.key} s={s} id={id} list={list} layout={layout} />;
          }

          case 'announcements': {
            if (data.announcements.length === 0) return null;
            return (
              <section key={s.key} aria-label={s.title} data-section={id} className="py-8 md:py-10" data-lighting={s.lighting ?? 'cobalt'}>
                <div className="container-page space-y-4">
                  {data.announcements.map((a) => (
                    <Reveal
                      key={a.id}
                      index={0}
                      className="relative isolate overflow-hidden rounded-[var(--radius-tile)] border border-accent/30 px-6 py-8 md:flex md:items-center md:justify-between md:gap-10 md:px-12 md:py-10"
                    >
                      <div
                        aria-hidden
                        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_140%_at_0%_50%,var(--l1),transparent_70%),linear-gradient(100deg,#121920,#07060d_70%)]"
                      />
                      <div aria-hidden className="grain absolute inset-0 -z-10" />
                      <div className="flex gap-5">
                        <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-accent-soft/40 bg-accent/15 text-accent-pale">
                          <Megaphone aria-hidden className="size-5" strokeWidth={1.4} />
                        </span>
                        <div>
                          <h2 className="font-display text-2xl text-fg md:text-3xl">{a.title}</h2>
                          <p className="mt-2 max-w-2xl text-fg-muted">{a.body}</p>
                        </div>
                      </div>
                      {a.cta ? (
                        <ButtonLink href={a.cta.href} variant="secondary" size="sm" className="mt-6 md:mt-0">
                          {a.cta.label}
                        </ButtonLink>
                      ) : null}
                    </Reveal>
                  ))}
                </div>
              </section>
            );
          }

          case 'about':
            if (layout === 'split') {
              // Editorial collage (P04): the photograph bleeds off the left edge of the
              // screen, an offset silver frame sits behind it and the copy overlaps it on
              // a dark glass plate. Phones: full-bleed photo, copy plate rising over it.
              return (
                <Wrap key={s.key} id={id} section={s} className="overflow-x-clip">
                  <div className="container-page about-collage">
                    <div className="about-media">
                      <div aria-hidden className="deco about-frame" />
                      <div className="photo-drift-wrap absolute inset-0">
                        <ArtPanel section={s} uid={`${id}-art`} className="about-photo h-full w-full" />
                      </div>
                      {s.eyebrow ? (
                        <p aria-hidden className="deco about-mark">
                          {s.eyebrow}
                        </p>
                      ) : null}
                    </div>
                    <Reveal index={1} className="about-copy">
                      {s.eyebrow ? <p className="eyebrow eyebrow-rule mb-5">{s.eyebrow}</p> : null}
                      <h2 id={`${id}-title`} className="font-display text-display-xl text-fg">
                        <AccentTitle text={s.title} />
                      </h2>
                      <div className="mt-8 space-y-5 text-lg leading-relaxed text-fg-muted">
                        {s.body?.map((p, i) => (
                          <p key={i} className={i === 0 ? 'text-xl text-fg-soft' : undefined}>
                            {p}
                          </p>
                        ))}
                      </div>
                      {s.cta ? (
                        <ButtonLink href={s.cta.href} variant="secondary" size="lg" className="mt-10">
                          {s.cta.label}
                        </ButtonLink>
                      ) : null}
                    </Reveal>
                  </div>
                </Wrap>
              );
            }
            return (
              <Wrap key={s.key} id={id} section={s}>
                <div className="container-page grid max-w-4xl items-center gap-10 text-center lg:gap-20">
                  <Reveal index={1}>
                    {s.eyebrow ? <p className="eyebrow mb-5">{s.eyebrow}</p> : null}
                    <h2 id={`${id}-title`} className="font-display text-display-xl text-fg">
                      <AccentTitle text={s.title} />
                    </h2>
                    <div className="mt-8 space-y-5 text-lg leading-relaxed text-fg-muted">
                      {s.body?.map((p, i) => (
                        <p key={i} className={i === 0 ? 'text-xl text-fg-soft' : undefined}>
                          {p}
                        </p>
                      ))}
                    </div>
                    {s.cta ? (
                      <ButtonLink href={s.cta.href} variant="secondary" size="lg" className="mt-10">
                        {s.cta.label}
                      </ButtonLink>
                    ) : null}
                  </Reveal>
                </div>
              </Wrap>
            );

          case 'customerService': {
            // Service promises are UI microcopy (messages/*.json); heading and intro come from Sanity.
            const points = [
              { icon: PackageCheck, label: t('home.servicePoints.discreet') },
              { icon: UserCheck, label: t('home.servicePoints.adults') },
              { icon: Globe2, label: t('home.servicePoints.languages') },
              { icon: ShieldCheck, label: t('home.servicePoints.privacy') },
            ];
            const centered = layout === 'centered';
            return (
              <Wrap key={s.key} id={id} section={s} tone="raised" className="overflow-hidden">
                <div aria-hidden className="service-glow pointer-events-none absolute -z-10" />
                <div
                  data-tilt-group
                  className={cn('container-page grid gap-10', !centered && 'lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:items-center lg:gap-20')}
                >
                  <BentoTilt card=".tilt-card" />
                  <div className={cn('relative', centered && 'mx-auto max-w-3xl text-center')}>
                    <SectionHeading id={`${id}-title`} eyebrow={s.eyebrow} title={s.title} intro={s.intro} stacked align={centered ? 'center' : 'start'} />
                    <div aria-hidden className={cn('service-emblem mt-10 hidden lg:flex', centered && 'lg:hidden')}>
                      <ShieldCheck className="size-10" strokeWidth={1.1} />
                    </div>
                  </div>
                  <ol className={cn('grid gap-3 sm:grid-cols-2 sm:gap-4 lg:gap-5', centered && 'lg:grid-cols-4')}>
                    {points.map(({ icon: Icon, label }, i) => (
                      <Reveal as="li" key={label} index={i}>
                        <div className="tilt-card info-card service-card relative flex h-full min-h-[11.5rem] flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-ink-900/80 p-6 md:min-h-[13rem] md:p-7">
                          <span aria-hidden className="service-numeral">
                            {String(i + 1).padStart(2, '0')}
                          </span>
                          <span className="info-card-icon relative inline-flex size-12 items-center justify-center rounded-2xl border border-line-strong bg-ink-800 text-accent-soft">
                            <Icon aria-hidden className="size-6" strokeWidth={1.4} />
                          </span>
                          <p className="relative mt-auto pt-8 text-[1.05rem] font-medium leading-snug text-fg">{label}</p>
                          <div aria-hidden className="tilt-light" />
                        </div>
                      </Reveal>
                    ))}
                  </ol>
                </div>
              </Wrap>
            );
          }

          case 'delivery': {
            const photo = s.image?.url ? s.image : undefined;
            // Spotlight = an image-led, cinematic card: the section photograph fills the
            // right of the frame (feathered into the copy side) and drifts slowly with scroll.
            const imageLed = layout === 'spotlight' && photo;
            if (imageLed) {
              // Full-bleed photography band (P04): no box. The photograph fills the right
              // of the screen behind a diagonal, silver-edged cut and drifts with scroll;
              // the copy sits on the dark side. Phones: photo band on top, cut on the diagonal.
              const look = sectionVisual(s);
              return (
                <section
                  key={s.key}
                  aria-labelledby={`${id}-title`}
                  data-section={id}
                  data-lighting={s.lighting ?? 'steel'}
                  className="home-section delivery-band relative isolate overflow-hidden"
                  data-testid="delivery-spotlight"
                  {...look.attrs}
                  style={look.style}
                >
                  <SectionBackdrop section={{ ...s, image: undefined }} background={look.background === 'photo' ? 'none' : look.background} />
                  <div aria-hidden className="delivery-band-media">
                    <div className="delivery-band-inner">
                      <div className="photo-drift absolute inset-0">
                        <ContentImage image={photo} decorative sizes="(min-width: 768px) 64vw, 100vw" className="object-[50%_22%]" />
                      </div>
                      <div className="spotlight-light" />
                      <div className="light-shafts" />
                    </div>
                  </div>
                  <div aria-hidden className="deco rule-glow absolute inset-x-0 top-0 opacity-60" />
                  <div aria-hidden className="deco rule-glow absolute inset-x-0 bottom-0 opacity-60" />
                  <div className="container-page relative z-[1] flex flex-col justify-center pb-16 md:min-h-[36rem] md:py-24 lg:min-h-[40rem]">
                    <Reveal index={0} className="delivery-band-copy">
                      {s.eyebrow ? <p className="eyebrow eyebrow-rule mb-5">{s.eyebrow}</p> : null}
                      <h2 id={`${id}-title`} className="font-display text-display-xl text-fg">
                        <AccentTitle text={s.title} />
                      </h2>
                      {s.intro ? <p className="mt-6 max-w-xl text-lg leading-relaxed text-fg-soft">{s.intro}</p> : null}
                      {s.cta ? (
                        <ButtonLink href={s.cta.href} className="mt-10 self-start" size="lg">
                          {s.cta.label}
                        </ButtonLink>
                      ) : null}
                    </Reveal>
                  </div>
                </section>
              );
            }
            return (
              <Wrap key={s.key} id={id} section={s}>
                <div className="container-page" data-tilt-group>
                  <BentoTilt card=".tilt-card" />
                  <Reveal index={0}>
                    <div
                      className={cn(
                        'tilt-card relative isolate grid overflow-hidden rounded-[var(--radius-tile)] border border-line-strong shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_50px_100px_-50px_rgb(91_141_184/0.35),0_30px_60px_-30px_rgb(0_0_0/0.9)]',
                        imageLed ? 'spotlight md:min-h-[32rem] lg:min-h-[36rem]' : 'md:min-h-[30rem] md:grid-cols-[1.2fr_1fr]',
                      )}
                      data-testid={imageLed ? 'delivery-spotlight' : undefined}
                    >
                      <ArtBackdrop className="-z-10" />
                      <div aria-hidden className="grain absolute inset-0 -z-10" />
                      {imageLed ? (
                        <div aria-hidden className="spotlight-media">
                          <div className="photo-drift absolute inset-0">
                            <ContentImage image={photo} decorative sizes="(min-width: 1408px) 58rem, (min-width: 768px) 66vw, 100vw" />
                          </div>
                          <div className="spotlight-light" />
                        </div>
                      ) : null}
                      <div className={cn('relative z-[1] flex flex-col justify-center p-8 sm:p-12 md:p-16', imageLed && 'spotlight-copy')}>
                        {s.eyebrow ? <p className="eyebrow eyebrow-rule mb-5">{s.eyebrow}</p> : null}
                        <h2 id={`${id}-title`} className="font-display text-display-lg text-fg">
                          <AccentTitle text={s.title} />
                        </h2>
                        {s.intro ? <p className="mt-6 max-w-xl text-lg leading-relaxed text-fg-soft">{s.intro}</p> : null}
                        {s.cta ? (
                          <ButtonLink href={s.cta.href} className="mt-10 self-start" size="lg">
                            {s.cta.label}
                          </ButtonLink>
                        ) : null}
                      </div>
                      {imageLed ? null : (
                        <div aria-hidden className="relative min-h-[16rem] md:min-h-0">
                          {photo ? (
                            <ContentImage image={photo} decorative sizes="(min-width: 768px) 45vw, 100vw" />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center">
                              <div className="ambient-float w-[min(80%,22rem)]">
                                <HeroArtwork motif={s.art ?? 'smoke'} uid={`${id}-art`} />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                      <div aria-hidden className="tilt-light" />
                    </div>
                  </Reveal>
                </div>
              </Wrap>
            );
          }

          case 'faq': {
            const faqs = data.faqs.slice(0, s.limit ?? 4);
            if (faqs.length === 0) return null;
            return (
              <Wrap key={s.key} id={id} section={s}>
                <div className={cn('container-page grid gap-10', layout === 'split' ? 'lg:grid-cols-[1fr_1.4fr] lg:gap-20' : 'max-w-4xl')}>
                  <div className={layout === 'split' ? 'lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start' : undefined}>
                    <SectionHeading
                      id={`${id}-title`}
                      eyebrow={s.eyebrow}
                      title={s.title}
                      intro={s.intro}
                      action={<SectionLink section={s} />}
                      stacked
                      align={layout === 'centered' ? 'center' : 'start'}
                    />
                  </div>
                  <Reveal index={1}>
                    <FaqList items={faqs} />
                  </Reveal>
                </div>
              </Wrap>
            );
          }

          case 'contact':
            return (
              <Wrap key={s.key} id={id} section={s} className="overflow-hidden py-16 md:py-24 xl:py-28">
                <div
                  aria-hidden
                  className="pointer-events-none absolute left-1/2 top-1/2 -z-10 w-[min(64rem,140vw)] -translate-x-1/2 -translate-y-1/2 opacity-70"
                >
                  <div className="ambient-spin">
                    <HeroArtwork motif={s.art ?? 'halo'} uid={`${id}-art`} />
                  </div>
                </div>
                <Reveal className={cn('container-page', layout === 'centered' ? 'text-center' : 'grid gap-10 md:grid-cols-2 md:items-end')} index={0}>
                  <div className={layout === 'centered' ? 'mx-auto max-w-3xl' : undefined}>
                    {s.eyebrow ? <p className="eyebrow mb-6">{s.eyebrow}</p> : null}
                    <h2 id={`${id}-title`} className="font-display text-display-xl text-fg">
                      <AccentTitle text={s.title} />
                    </h2>
                  </div>
                  <div className={layout === 'centered' ? 'mx-auto max-w-xl' : undefined}>
                    <p className="mt-6 text-lg leading-relaxed text-fg-muted">{data.settings.contact.verified ? s.intro : t('home.contactUnverified')}</p>
                    {s.cta ? (
                      <ButtonLink href={s.cta.href} className="mt-10" size="lg">
                        {s.cta.label}
                      </ButtonLink>
                    ) : null}
                  </div>
                </Reveal>
              </Wrap>
            );

          case 'imageBand': {
            // Edge-to-edge lifestyle photograph between sections (no image, no band).
            if (!s.image?.url) return null;
            const look = sectionVisual(s);
            return (
              <section
                key={s.key}
                aria-labelledby={`${id}-title`}
                data-section={id}
                data-lighting={s.lighting ?? 'midnight'}
                className="home-section image-band relative isolate overflow-hidden"
                {...look.attrs}
                style={look.style}
              >
                <div className="image-band-media absolute -z-10">
                  <ArtDirectedImage image={s.image} mobileImage={s.mobileImage} sizes="100vw" decorative />
                </div>
                <div aria-hidden className="image-band-scrim absolute inset-0 -z-10" />
                <div aria-hidden className="deco steel-sweep absolute inset-0 -z-10 opacity-70" />
                {look.background === 'none' || look.background === 'photo' ? null : (
                  <SectionBackdrop section={s} background={look.background === 'steel' ? 'shafts' : look.background} />
                )}
                <div aria-hidden className="deco rule-glow absolute inset-x-0 top-0 opacity-60" />
                <div aria-hidden className="deco image-band-glint" />
                <div className="container-page flex min-h-[28rem] flex-col justify-end py-16 md:min-h-[42rem] md:py-24">
                  <Reveal index={0} className="max-w-2xl">
                    {s.eyebrow ? <p className="eyebrow eyebrow-rule mb-5">{s.eyebrow}</p> : null}
                    <h2 id={`${id}-title`} className="font-display text-display-xl text-fg">
                      <AccentTitle text={s.title} />
                    </h2>
                    {s.intro ? <p className="mt-6 max-w-xl text-lg leading-relaxed text-fg-soft md:text-xl">{s.intro}</p> : null}
                    {s.cta ? (
                      <ButtonLink href={s.cta.href} size="lg" className="mt-10">
                        {s.cta.label}
                      </ButtonLink>
                    ) : null}
                  </Reveal>
                </div>
              </section>
            );
          }

          default:
            return null;
        }
      })}
    </>
  );
}

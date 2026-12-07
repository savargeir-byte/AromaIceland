import type { ReactNode } from 'react';
import { ArrowRight, Globe2, Megaphone, ShieldCheck, ShoppingBag, Truck } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import type {
  Announcement,
  Category,
  FaqItem,
  HomeSection,
  Product,
  SiteSettings,
} from '@/lib/content/types';
import { ButtonLink } from '@/components/ui/button';
import { SectionHeading } from '@/components/ui/section-heading';
import { ProductCard } from '@/components/catalog/product-card';
import { CategoryCard } from '@/components/catalog/category-card';
import { FaqList } from '@/components/content/faq-list';
import { Art } from '@/components/ui/art';
import { Link } from '@/i18n/navigation';

export interface HomeData {
  products: Product[];
  categories: Category[];
  faqs: FaqItem[];
  announcements: Announcement[];
  settings: SiteSettings;
}

function SectionCta({ section }: { section: HomeSection }) {
  if (!section.cta) return null;
  return (
    <Link href={section.cta.href} className="group inline-flex items-center gap-2 text-sm text-fg-muted transition-colors hover:text-fg">
      {section.cta.label}
      <ArrowRight aria-hidden className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
    </Link>
  );
}

function Wrap({ id, children, tone = 'plain' }: { id: string; children: ReactNode; tone?: 'plain' | 'raised' }) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      data-section={id}
      className={tone === 'raised' ? 'relative border-y border-line bg-ink-800/60 py-20 md:py-28' : 'py-20 md:py-28'}
    >
      <div className="container-page">{children}</div>
    </section>
  );
}

export async function HomeSections({ sections, data, locale }: { sections: HomeSection[]; data: HomeData; locale: Locale }) {
  const t = await getTranslations({ locale });
  const visible = sections.filter((s) => s.visible);

  return (
    <>
      {visible.map((s) => {
        const id = `home-${s.key}`;
        switch (s.type) {
          case 'featuredCategories': {
            const cats = data.categories.filter((c) => c.featured).slice(0, s.limit ?? 4);
            if (cats.length === 0) return null;
            return (
              <Wrap key={s.key} id={id}>
                <SectionHeading id={`${id}-title`} eyebrow={s.eyebrow} title={s.title} intro={s.intro} action={<SectionCta section={s} />} />
                <ul className="mt-12 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
                  {cats.map((c) => (
                    <li key={c.id}>
                      <CategoryCard category={c} />
                    </li>
                  ))}
                </ul>
              </Wrap>
            );
          }
          case 'featuredProducts':
          case 'newArrivals': {
            const list = (
              s.type === 'featuredProducts'
                ? data.products.filter((p) => p.featured)
                : [...data.products].filter((p) => p.isNew).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
            ).slice(0, s.limit ?? 4);
            if (list.length === 0) return null;
            return (
              <Wrap key={s.key} id={id} tone={s.type === 'newArrivals' ? 'raised' : 'plain'}>
                <SectionHeading id={`${id}-title`} eyebrow={s.eyebrow} title={s.title} intro={s.intro} action={<SectionCta section={s} />} />
                <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-6 lg:grid-cols-4">
                  {list.map((p) => (
                    <li key={p.id}>
                      <ProductCard product={p} />
                    </li>
                  ))}
                </ul>
              </Wrap>
            );
          }
          case 'announcements': {
            if (data.announcements.length === 0) return null;
            return (
              <section key={s.key} aria-label={s.title} data-section={id} className="py-6">
                <div className="container-page space-y-4">
                  {data.announcements.map((a) => (
                    <div
                      key={a.id}
                      className="relative overflow-hidden rounded-[var(--radius-card)] border border-accent/25 bg-[linear-gradient(120deg,rgb(126_34_206/0.25),rgb(24_24_31/0.9)_55%)] px-6 py-8 md:flex md:items-center md:justify-between md:gap-10 md:px-10"
                    >
                      <div className="flex gap-4">
                        <Megaphone aria-hidden className="mt-1 size-5 shrink-0 text-accent-soft" strokeWidth={1.5} />
                        <div>
                          <h2 className="font-display text-2xl text-fg">{a.title}</h2>
                          <p className="mt-1.5 max-w-2xl text-sm text-fg-muted">{a.body}</p>
                        </div>
                      </div>
                      {a.cta ? (
                        <ButtonLink href={a.cta.href} variant="secondary" size="sm" className="mt-6 md:mt-0">
                          {a.cta.label}
                        </ButtonLink>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            );
          }
          case 'about':
            return (
              <Wrap key={s.key} id={id}>
                <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
                  <div className="relative aspect-[4/5] overflow-hidden rounded-[var(--radius-card)] border border-line max-lg:order-2 lg:aspect-[5/6]">
                    <Art seed={97} hue={262} motif="vessel" decorative />
                  </div>
                  <div>
                    {s.eyebrow ? <p className="eyebrow mb-4">{s.eyebrow}</p> : null}
                    <h2 id={`${id}-title`} className="font-display text-display-lg text-fg">
                      {s.title}
                    </h2>
                    <div className="mt-6 space-y-4 text-fg-muted">
                      {s.body?.map((p, i) => (
                        <p key={i}>{p}</p>
                      ))}
                    </div>
                    {s.cta ? (
                      <ButtonLink href={s.cta.href} variant="secondary" className="mt-10">
                        {s.cta.label}
                      </ButtonLink>
                    ) : null}
                  </div>
                </div>
              </Wrap>
            );
          case 'customerService': {
            const points = [
              { icon: ShoppingBag, label: t('home.servicePoints.bag') },
              { icon: Globe2, label: t('home.servicePoints.languages') },
              { icon: ShieldCheck, label: t('home.servicePoints.noData') },
            ];
            return (
              <Wrap key={s.key} id={id} tone="raised">
                <SectionHeading id={`${id}-title`} eyebrow={s.eyebrow} title={s.title} intro={s.intro} />
                <ul className="mt-12 grid gap-4 sm:grid-cols-3">
                  {points.map(({ icon: Icon, label }) => (
                    <li key={label} className="card-surface flex items-center gap-4 p-6">
                      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent-soft">
                        <Icon aria-hidden className="size-5" strokeWidth={1.5} />
                      </span>
                      <span className="text-sm text-fg-muted">{label}</span>
                    </li>
                  ))}
                </ul>
              </Wrap>
            );
          }
          case 'delivery':
            return (
              <Wrap key={s.key} id={id}>
                <div className="card-surface glow-purple flex flex-col gap-8 p-8 md:flex-row md:items-center md:justify-between md:p-12">
                  <div className="flex gap-5">
                    <Truck aria-hidden className="mt-1 size-7 shrink-0 text-accent-soft" strokeWidth={1.25} />
                    <div>
                      {s.eyebrow ? <p className="eyebrow mb-3">{s.eyebrow}</p> : null}
                      <h2 id={`${id}-title`} className="font-display text-display-md text-fg">
                        {s.title}
                      </h2>
                      {s.intro ? <p className="mt-3 max-w-xl text-fg-muted">{s.intro}</p> : null}
                    </div>
                  </div>
                  {s.cta ? (
                    <ButtonLink href={s.cta.href} variant="secondary">
                      {s.cta.label}
                    </ButtonLink>
                  ) : null}
                </div>
              </Wrap>
            );
          case 'faq': {
            const faqs = data.faqs.slice(0, s.limit ?? 4);
            if (faqs.length === 0) return null;
            return (
              <Wrap key={s.key} id={id}>
                <div className="grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
                  <SectionHeading
                    id={`${id}-title`}
                    eyebrow={s.eyebrow}
                    title={s.title}
                    intro={s.intro}
                    action={<SectionCta section={s} />}
                    className="md:flex-col md:items-start md:justify-start"
                  />
                  <FaqList items={faqs} />
                </div>
              </Wrap>
            );
          }
          case 'contact':
            return (
              <Wrap key={s.key} id={id} tone="raised">
                <div className="mx-auto max-w-2xl text-center">
                  {s.eyebrow ? <p className="eyebrow mb-4">{s.eyebrow}</p> : null}
                  <h2 id={`${id}-title`} className="font-display text-display-lg text-fg">
                    {s.title}
                  </h2>
                  <p className="mt-5 text-fg-muted">
                    {data.settings.contact.verified ? s.intro : t('home.contactUnverified')}
                  </p>
                  {s.cta ? (
                    <ButtonLink href={s.cta.href} className="mt-10">
                      {s.cta.label}
                    </ButtonLink>
                  ) : null}
                </div>
              </Wrap>
            );
          default:
            return null;
        }
      })}
    </>
  );
}

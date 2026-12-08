import { useTranslations } from 'next-intl';
import { ButtonLink } from '@/components/ui/button';
import { HeroArtwork } from '@/components/art/hero-art';

export default function NotFound() {
  const t = useTranslations('notFound');
  return (
    <section className="relative isolate -mt-[var(--header-h)] overflow-hidden" data-testid="not-found" data-lighting="nebula">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_75%_30%,var(--l1),transparent_70%),radial-gradient(50%_60%_at_0%_100%,var(--l3),transparent_70%)] opacity-70" />
      <div aria-hidden className="grain absolute inset-0 -z-10" />
      <div aria-hidden className="pointer-events-none absolute right-[-6%] top-1/2 -z-10 w-[min(36rem,70vw)] -translate-y-1/2 opacity-60 md:right-[4%] md:opacity-90">
        <div className="ambient-float">
          <HeroArtwork motif="prism" uid="nf-prism" />
        </div>
      </div>
      <div className="container-page flex min-h-[85svh] flex-col items-start justify-center pb-24 pt-[calc(var(--header-h)+6rem)]">
        <p className="eyebrow eyebrow-rule mb-6">{t('eyebrow')}</p>
        <h1 className="max-w-2xl font-display text-display-xl text-fg">{t('title')}</h1>
        <p className="mt-6 max-w-lg text-lg text-fg-muted">{t('body')}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <ButtonLink href="/" size="lg">
            {t('home')}
          </ButtonLink>
          <ButtonLink href="/products" size="lg" variant="secondary">
            {t('products')}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

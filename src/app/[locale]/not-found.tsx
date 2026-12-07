import { useTranslations } from 'next-intl';
import { ButtonLink } from '@/components/ui/button';
import { Art } from '@/components/ui/art';

export default function NotFound() {
  const t = useTranslations('notFound');
  return (
    <section className="relative isolate overflow-hidden" data-testid="not-found">
      <div aria-hidden className="absolute inset-0 -z-10 opacity-60">
        <Art seed={404} hue={268} motif="aurora" decorative />
        <div className="absolute inset-0 bg-gradient-to-b from-ink-900/40 via-ink-900/70 to-ink-900" />
      </div>
      <div className="container-page flex min-h-[70svh] flex-col items-start justify-center py-24">
        <p className="eyebrow mb-6">{t('eyebrow')}</p>
        <h1 className="font-display text-display-xl text-fg">{t('title')}</h1>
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

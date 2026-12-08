'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { RotateCcw } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui/button';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('error');
  const tn = useTranslations('notFound');
  useEffect(() => {
    // Only the digest is logged; error details are never shown to visitors.
    console.error('[page-error]', error.digest ?? 'no-digest');
  }, [error]);
  return (
    <section role="alert" className="relative isolate overflow-hidden">
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(50%_70%_at_80%_20%,rgb(139_92_246/0.22),transparent_70%)]" />
      <div className="container-page flex min-h-[65svh] flex-col items-start justify-center py-24">
        <h1 className="max-w-2xl font-display text-display-lg text-fg">{t('title')}</h1>
        <p className="mt-5 max-w-lg text-lg text-fg-muted">{t('body')}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Button size="lg" onClick={reset}>
            <RotateCcw aria-hidden className="size-4" />
            {t('retry')}
          </Button>
          <ButtonLink href="/" size="lg" variant="secondary">
            {tn('home')}
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

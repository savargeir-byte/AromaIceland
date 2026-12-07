'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('error');
  useEffect(() => {
    // Only the digest is logged; error details are never shown to visitors.
    console.error('[page-error]', error.digest ?? 'no-digest');
  }, [error]);
  return (
    <section className="container-page flex min-h-[60svh] flex-col items-start justify-center py-24">
      <h1 className="font-display text-display-lg text-fg">{t('title')}</h1>
      <p className="mt-4 max-w-lg text-fg-muted">{t('body')}</p>
      <Button className="mt-8" onClick={reset}>
        {t('retry')}
      </Button>
    </section>
  );
}

import { useTranslations } from 'next-intl';
import { FlaskConical } from 'lucide-react';

export function DemoBanner() {
  const t = useTranslations('common');
  return (
    <div role="note" className="border-b border-line bg-ink-950 text-[0.78rem] text-fg-muted">
      <div className="container-page flex items-center justify-center gap-2 py-2 text-center">
        <FlaskConical aria-hidden className="size-3.5 shrink-0 text-accent-soft" />
        <p>{t('demoBanner')}</p>
      </div>
    </div>
  );
}

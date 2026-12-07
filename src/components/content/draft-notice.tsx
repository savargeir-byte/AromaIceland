import { FileWarning } from 'lucide-react';
import { useTranslations } from 'next-intl';

export function DraftNotice() {
  const t = useTranslations('legal');
  return (
    <div role="note" data-testid="draft-notice" className="mb-10 flex gap-4 rounded-2xl border border-warning/30 bg-warning/[0.06] p-5">
      <FileWarning aria-hidden className="mt-0.5 size-5 shrink-0 text-warning" strokeWidth={1.5} />
      <div>
        <p className="font-medium text-warning">{t('draftTitle')}</p>
        <p className="mt-1 text-sm text-fg-muted">{t('draftBody')}</p>
      </div>
    </div>
  );
}

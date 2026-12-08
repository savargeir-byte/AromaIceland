import { draftMode } from 'next/headers';
import { Eye } from 'lucide-react';
import { VisualEditing } from 'next-sanity/visual-editing';

/** Visible only while Sanity draft preview is active (never for regular visitors). */
export async function DraftModeBanner({ locale }: { locale: string }) {
  let enabled = false;
  try {
    enabled = (await draftMode()).isEnabled;
  } catch {
    enabled = false;
  }
  if (!enabled) return null;
  return (
    <>
    <div role="status" className="sticky top-0 z-50 bg-warning text-ink-900">
      <div className="container-page flex items-center justify-center gap-3 py-2 text-sm font-medium">
        <Eye aria-hidden className="size-4" />
        <span>{locale === 'is' ? 'Forskoðun á drögum' : 'Draft preview'}</span>
        <a href={`/api/draft-mode/disable?redirect=/${locale}`} className="underline underline-offset-2">
          {locale === 'is' ? 'Hætta forskoðun' : 'Exit preview'}
        </a>
      </div>
    </div>
    {/* Click-to-edit overlays for Sanity Presentation (draft mode only). */}
    <VisualEditing />
    </>
  );
}

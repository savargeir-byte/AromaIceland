import { draftMode } from 'next/headers';
import { Eye } from 'lucide-react';
import { VisualEditing } from 'next-sanity/visual-editing';
import { serverEnv } from '@/lib/env.server';

/**
 * Visible only while draft preview is active (never for regular visitors): Sanity's
 * Presentation preview, or on the D1 deployment the signed CMS preview (no Sanity
 * click-to-edit overlay there).
 */
export async function DraftModeBanner({ locale }: { locale: string }) {
  let enabled = false;
  try {
    enabled = (await draftMode()).isEnabled;
  } catch {
    enabled = false;
  }
  if (!enabled) return null;
  const d1 = serverEnv().CONTENT_SOURCE === 'd1';
  const exit = d1 ? `/api/cms/preview/disable?redirect=/${locale}` : `/api/draft-mode/disable?redirect=/${locale}`;
  return (
    <>
    <div role="status" className="sticky top-0 z-50 bg-warning text-ink-900">
      <div className="container-page flex items-center justify-center gap-3 py-2 text-sm font-medium">
        <Eye aria-hidden className="size-4" />
        <span>{locale === 'is' ? 'Forskoðun á drögum' : 'Draft preview'}</span>
        <a href={exit} className="underline underline-offset-2">
          {locale === 'is' ? 'Hætta forskoðun' : 'Exit preview'}
        </a>
      </div>
    </div>
    {/* Click-to-edit overlays for Sanity Presentation (draft mode only). */}
    {d1 ? null : <VisualEditing />}
    </>
  );
}

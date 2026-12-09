import { ArrowUpRight, LifeBuoy } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import type { PageKey } from '@/lib/content/types';
import { Link } from '@/i18n/navigation';
import { ButtonLink } from '@/components/ui/button';

/**
 * Right-hand column of a content page on wide screens (sticky), and a closing
 * card on phones:
 *
 *  - "On this page": anchors to the body's own h2 headings (only when there
 *    are at least two; hidden on phones where the page is short to scroll),
 *  - a help card linking to the FAQ and contact pages (never to the page the
 *    reader is already on), in the same place on every content page.
 *    All wording is UI microcopy from messages/*.json.
 */
export async function PageAside({ locale, pageKey, headings }: { locale: Locale; pageKey: PageKey; headings: { id: string; text: string }[] }) {
  const t = await getTranslations({ locale, namespace: 'legal' });
  const toc = headings.length >= 2;
  const onContact = pageKey === 'contact';
  return (
    <aside className="lg:sticky lg:top-[calc(var(--header-h)+2rem)] lg:self-start" data-testid="page-aside">
      <div className="space-y-6">
        {toc ? (
          <nav aria-label={t('onThisPage')} className="hidden lg:block">
            <p className="eyebrow mb-4">{t('onThisPage')}</p>
            <ol className="border-l border-line">
              {headings.map((h) => (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    className="-ml-px flex min-h-11 items-center border-l border-transparent py-2 pl-4 text-[0.95rem] leading-snug text-fg-muted transition-colors hover:border-accent-soft hover:text-fg"
                  >
                    {h.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        ) : null}
        <div className="aside-help relative isolate overflow-hidden rounded-[var(--radius-card)] border border-line-strong p-6 md:p-7">
          <div
            aria-hidden
            className="absolute inset-0 -z-10 bg-[radial-gradient(90%_70%_at_100%_0%,rgb(91_141_184/0.28),transparent_70%),linear-gradient(160deg,var(--color-ink-700),var(--color-ink-900))]"
          />
          <span className="inline-flex size-11 items-center justify-center rounded-2xl border border-line-strong bg-ink-800 text-accent-soft shadow-[0_0_28px_-6px_rgb(91_141_184/0.7)]">
            <LifeBuoy aria-hidden className="size-5" strokeWidth={1.4} />
          </span>
          <p className="mt-5 font-display text-xl font-semibold tracking-[-0.02em] text-fg">{t('helpTitle')}</p>
          <p className="mt-2 text-[0.95rem] leading-relaxed text-fg-muted">{t('helpBody')}</p>
          <div className="mt-6 flex flex-col gap-3">
            {onContact ? (
              <ButtonLink href="/faq" variant="secondary" size="md" className="self-start">
                {t('helpFaq')}
              </ButtonLink>
            ) : (
              <ButtonLink href="/contact" variant="secondary" size="md" className="self-start">
                {t('helpContact')}
              </ButtonLink>
            )}
            {pageKey !== 'faq' && !onContact ? (
              <Link
                href="/faq"
                className="group inline-flex min-h-11 items-center gap-2 self-start text-sm font-semibold text-accent-soft transition-colors hover:text-fg"
              >
                {t('helpFaq')}
                <ArrowUpRight aria-hidden className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </aside>
  );
}

'use client';

import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { locales, pathnames, type AppPathname } from '@/i18n/routing';
import { cn } from '@/lib/cn';

/**
 * Switches language while preserving the current page (including product /
 * category slugs, which are shared between locales). Rendered as real links so
 * it works without JavaScript and can be crawled.
 */
export function LanguageSwitcher({ className, variant = 'compact' }: { className?: string; variant?: 'compact' | 'full' }) {
  const locale = useLocale();
  const t = useTranslations('common');
  const pathname = usePathname();
  const params = useParams<{ slug?: string }>();

  const known = (Object.keys(pathnames) as AppPathname[]).includes(pathname as AppPathname);
  const href = (
    known
      ? pathname.includes('[slug]') && params.slug
        ? { pathname, params: { slug: params.slug } }
        : { pathname }
      : { pathname: '/' }
  ) as Parameters<typeof Link>[0]['href'];

  return (
    <div
      role="group"
      aria-label={t('switchLanguage')}
      className={cn(
        'flex items-center gap-0.5 rounded-full border border-line bg-ink-900/50 p-0.5 shadow-[inset_0_1px_2px_rgb(0_0_0/0.4)] backdrop-blur-md',
        variant === 'full' && 'w-full',
        className,
      )}
    >
      {locales.map((l) => {
        const active = l === locale;
        return (
          <Link
            key={l}
            href={href}
            locale={l}
            hrefLang={l}
            lang={l}
            aria-current={active ? 'true' : undefined}
            className={cn(
              'inline-flex items-center justify-center rounded-full font-semibold uppercase tracking-[0.14em] transition-[background-color,color,box-shadow] duration-300',
              variant === 'full' ? 'h-11 flex-1 px-4 text-[0.8rem] normal-case tracking-normal' : 'h-9 min-w-10 px-2.5 text-[0.7rem]',
              active
                ? 'bg-[linear-gradient(180deg,#8b2fea,#6d28d9)] text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25),0_4px_14px_-4px_rgb(139_92_246/0.7)]'
                : 'text-fg-muted hover:bg-white/[0.06] hover:text-fg',
            )}
          >
            {variant === 'full' ? (
              t(`languageNames.${l}`)
            ) : (
              <>
                <span aria-hidden>{l}</span>
                <span className="sr-only">{t(`languageNames.${l}`)}</span>
              </>
            )}
          </Link>
        );
      })}
    </div>
  );
}

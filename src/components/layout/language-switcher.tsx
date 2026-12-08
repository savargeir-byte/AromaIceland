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
    <div role="group" aria-label={t('switchLanguage')} className={cn('flex items-center gap-1', className)}>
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
              'inline-flex h-10 min-w-10 items-center justify-center rounded-full px-2.5 text-xs font-medium uppercase tracking-[0.14em] transition-colors',
              active ? 'bg-accent/25 text-fg ring-1 ring-accent-soft/30' : 'text-fg-subtle hover:text-fg',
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

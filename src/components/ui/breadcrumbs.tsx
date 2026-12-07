import { ChevronRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link, getPathname } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { InternalHref } from '@/lib/content/types';
import { siteUrl } from '@/lib/env';
import { JsonLd } from './json-ld';

export type Crumb = { label: string; href?: InternalHref };

/** Visible breadcrumb trail + BreadcrumbList structured data. */
export async function Breadcrumbs({ items, locale }: { items: Crumb[]; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'common' });
  const all: Crumb[] = [{ label: t('home'), href: { pathname: '/' } }, ...items];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: all.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      ...(c.href ? { item: siteUrl + getPathname({ locale, href: c.href }) } : {}),
    })),
  };
  return (
    <>
      <nav aria-label={t('breadcrumb')} className="text-sm text-fg-subtle">
        <ol className="flex flex-wrap items-center gap-1.5">
          {all.map((c, i) => {
            const last = i === all.length - 1;
            return (
              <li key={i} className="flex items-center gap-1.5">
                {c.href && !last ? (
                  <Link href={c.href} className="transition-colors hover:text-fg">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current={last ? 'page' : undefined} className={last ? 'text-fg-muted' : undefined}>
                    {c.label}
                  </span>
                )}
                {!last ? <ChevronRight aria-hidden className="size-3.5 opacity-60" /> : null}
              </li>
            );
          })}
        </ol>
      </nav>
      <JsonLd data={jsonLd} />
    </>
  );
}

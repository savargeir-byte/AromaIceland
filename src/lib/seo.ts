import type { Metadata } from 'next';
import { getPathname } from '@/i18n/navigation';
import { defaultLocale, locales, type Locale } from '@/i18n/routing';
import type { InternalHref } from '@/lib/content/types';
import { isIndexable, siteUrl } from '@/lib/env';

export const SITE_NAME = 'Aroma Iceland';

export function absoluteUrl(locale: Locale, href: InternalHref): string {
  return siteUrl + getPathname({ locale, href });
}

export function alternatesFor(locale: Locale, href: InternalHref): NonNullable<Metadata['alternates']> {
  const languages: Record<string, string> = {};
  for (const l of locales) languages[l] = absoluteUrl(l, href);
  languages['x-default'] = absoluteUrl(defaultLocale, href);
  return { canonical: absoluteUrl(locale, href), languages };
}

/** Non-production deployments (local, preview) and demonstration content must never be indexed. */
export function robotsFor(noIndex?: boolean): Metadata['robots'] {
  if (!isIndexable() || noIndex) return { index: false, follow: false, googleBot: { index: false, follow: false } };
  return { index: true, follow: true };
}

export function buildMetadata({
  locale,
  href,
  title,
  description,
  noIndex,
  absoluteTitle = false,
  type = 'website',
}: {
  locale: Locale;
  href: InternalHref;
  title: string;
  description?: string;
  noIndex?: boolean;
  absoluteTitle?: boolean;
  type?: 'website' | 'article';
}): Metadata {
  const url = absoluteUrl(locale, href);
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: alternatesFor(locale, href),
    robots: robotsFor(noIndex),
    openGraph: {
      type,
      url,
      title,
      description,
      siteName: SITE_NAME,
      locale: locale === 'is' ? 'is_IS' : 'en_GB',
      alternateLocale: locale === 'is' ? ['en_GB'] : ['is_IS'],
      images: [{ url: `${siteUrl}/${locale}/opengraph-image`, width: 1200, height: 630, alt: SITE_NAME }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [`${siteUrl}/${locale}/opengraph-image`] },
  };
}

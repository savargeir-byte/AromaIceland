import type { Metadata } from 'next';
import { getPathname } from '@/i18n/navigation';
import { defaultLocale, locales, type Locale } from '@/i18n/routing';
import type { ImageAsset, InternalHref } from '@/lib/content/types';
import { siteUrl } from '@/lib/env';
import { isIndexable } from '@/lib/env.server';

export const SITE_NAME = 'Aroma Iceland';

/** Open Graph / Twitter card size (Facebook, LinkedIn, X and Slack all use 1.91:1). */
export const OG_IMAGE_SIZE = { width: 1200, height: 630 } as const;

export function absoluteUrl(locale: Locale, href: InternalHref): string {
  return siteUrl + getPathname({ locale, href });
}

/** Canonical (this locale) + hreflang for every locale + x-default (Icelandic). */
export function alternatesFor(locale: Locale, href: InternalHref): NonNullable<Metadata['alternates']> {
  return { canonical: absoluteUrl(locale, href), languages: languageAlternates(href) };
}

export function languageAlternates(href: InternalHref): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const l of locales) languages[l] = absoluteUrl(l, href);
  languages['x-default'] = absoluteUrl(defaultLocale, href);
  return languages;
}

/**
 * Robots meta for a page. Every non-indexable deployment (see src/lib/seo-indexing.ts)
 * is `noindex, nofollow`; on an indexable deployment a page the owner hid from search
 * engines is `noindex, follow` so links on it still count.
 */
export function robotsFor(noIndex?: boolean): Metadata['robots'] {
  if (!isIndexable()) return { index: false, follow: false, googleBot: { index: false, follow: false } };
  if (noIndex) return { index: false, follow: true };
  return { index: true, follow: true };
}

/** Make a site-relative image path absolute; absolute URLs pass through. */
export function absoluteAssetUrl(url: string): string {
  return url.startsWith('/') ? siteUrl + url : url;
}

/**
 * Social sharing image for a content image. Sanity CDN images are cropped server-side
 * to exactly 1200 × 630 JPEG (around the editor's hotspot when set); other images are
 * used as they are. Returns undefined when the asset has no URL (generated artwork).
 */
export function ogImageFor(image: ImageAsset | undefined, fallbackAlt: string): { url: string; width?: number; height?: number; alt: string } | undefined {
  if (!image?.url) return undefined;
  const alt = image.alt || fallbackAlt;
  let url: URL;
  try {
    url = new URL(absoluteAssetUrl(image.url));
  } catch {
    return undefined;
  }
  if (url.hostname !== 'cdn.sanity.io') {
    return { url: url.toString(), ...(image.width && image.height ? { width: image.width, height: image.height } : {}), alt };
  }
  url.searchParams.delete('auto');
  url.searchParams.set('w', String(OG_IMAGE_SIZE.width));
  url.searchParams.set('h', String(OG_IMAGE_SIZE.height));
  url.searchParams.set('fit', 'crop');
  url.searchParams.set('fm', 'jpg');
  url.searchParams.set('q', '80');
  if (image.hotspot) {
    url.searchParams.set('crop', 'focalpoint');
    url.searchParams.set('fp-x', image.hotspot.x.toFixed(3));
    url.searchParams.set('fp-y', image.hotspot.y.toFixed(3));
  }
  return { url: url.toString(), ...OG_IMAGE_SIZE, alt };
}

/**
 * The per-locale default card, a static PNG in public/og/ (rendered once, so no image
 * generation runs on the server; keeps the Cloudflare Worker small and within its CPU limit).
 */
export function defaultOgImage(locale: Locale) {
  return { url: `${siteUrl}/og/default-${locale}.png`, ...OG_IMAGE_SIZE, alt: SITE_NAME };
}

export function buildMetadata({
  locale,
  href,
  title,
  description,
  noIndex,
  absoluteTitle = false,
  type = 'website',
  image,
}: {
  locale: Locale;
  href: InternalHref;
  title: string;
  description?: string;
  noIndex?: boolean;
  absoluteTitle?: boolean;
  type?: 'website' | 'article';
  /** First image with a URL wins; resolved by pageMetadata() (document → site default). */
  image?: ImageAsset;
}): Metadata {
  const url = absoluteUrl(locale, href);
  const og = ogImageFor(image, title) ?? defaultOgImage(locale);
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
      images: [og],
    },
    twitter: { card: 'summary_large_image', title, description, images: [{ url: og.url, alt: og.alt }] },
  };
}

/**
 * Google Search Console HTML-tag token from GOOGLE_SITE_VERIFICATION. Accepts the bare
 * token or the whole `<meta name="google-site-verification" content="…">` tag the owner
 * may paste; anything else is ignored (nothing is rendered).
 */
export function googleVerificationToken(raw: string | undefined): string | undefined {
  const value = raw?.trim();
  if (!value) return undefined;
  const token = /content\s*=\s*["']([^"']+)["']/i.exec(value)?.[1]?.trim() ?? value;
  return /^[A-Za-z0-9_-]{10,128}$/.test(token) ? token : undefined;
}

/** Search engines cut meta descriptions at about 155-160 characters. */
export const META_DESCRIPTION_MAX = 160;

/**
 * The first usable candidate as a meta description: whitespace collapsed and cut at a word boundary
 * (with an ellipsis) when longer than 160 characters. Only text that already exists on the site is
 * ever used, nothing is invented. Returns undefined when every candidate is empty.
 */
export function metaDescription(...candidates: (string | undefined)[]): string | undefined {
  for (const c of candidates) {
    const text = c?.replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (text.length <= META_DESCRIPTION_MAX) return text;
    const cut = text.slice(0, META_DESCRIPTION_MAX - 1);
    const at = cut.lastIndexOf(' ');
    return `${(at > 80 ? cut.slice(0, at) : cut).replace(/[\s,.;:–-]+$/, '')}…`;
  }
  return undefined;
}

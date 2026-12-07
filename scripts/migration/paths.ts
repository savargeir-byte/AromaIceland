/**
 * Localized URL computation for the new site, derived from the next-intl
 * `pathnames` map so redirects always match the real routes.
 */
import { locales, pathnames, type AppPathname, type Locale } from '../../src/i18n/routing';
import type { EntityType, StaticRouteKey } from './schemas';

export const STATIC_ROUTE_KEYS = (Object.keys(pathnames) as AppPathname[])
  .filter((p) => p !== '/' && !p.includes('['))
  .map((p) => p.slice(1)) as StaticRouteKey[];

export function isStaticRouteKey(value: string): value is StaticRouteKey {
  return (STATIC_ROUTE_KEYS as string[]).includes(value);
}

function localizedPattern(key: AppPathname, locale: Locale): string {
  const entry = pathnames[key];
  return typeof entry === 'string' ? entry : entry[locale];
}

function withLocalePrefix(path: string, locale: Locale): string {
  return path === '/' ? `/${locale}` : `/${locale}${path}`;
}

/**
 * Public URL of an entity on the new site (`localePrefix: 'always'`).
 *
 * - `product`  → `/is/vorur/<slug>` · `/en/products/<slug>`
 * - `category` → `/is/flokkar/<slug>` · `/en/categories/<slug>`
 * - `page`     → slug is a static route key (`about`, `terms`, `products`, …) → `/is/um-okkur`
 * - `home`     → `/is` · `/en` (slug ignored)
 *
 * Throws for an unknown page key.
 */
export function computeNewPath(entityType: EntityType, slug: string, locale: Locale): string {
  switch (entityType) {
    case 'home':
      return withLocalePrefix('/', locale);
    case 'product':
      return withLocalePrefix(localizedPattern('/products/[slug]', locale).replace('[slug]', slug), locale);
    case 'category':
      return withLocalePrefix(localizedPattern('/categories/[slug]', locale).replace('[slug]', slug), locale);
    case 'page': {
      if (!isStaticRouteKey(slug)) {
        throw new Error(`Unknown page "${slug}". Use one of: ${STATIC_ROUTE_KEYS.join(', ')}`);
      }
      return withLocalePrefix(localizedPattern(`/${slug}` as AppPathname, locale), locale);
    }
  }
}

/** True when `path` is (or would be) served by the new site, so it must never be a redirect source. */
export function isNewSitePath(path: string): boolean {
  for (const locale of locales) {
    for (const key of Object.keys(pathnames) as AppPathname[]) {
      const pattern = withLocalePrefix(localizedPattern(key, locale), locale);
      const regex = new RegExp(`^${pattern.replace(/[.*+?^${}()|\\]/g, '\\$&').replace('[slug]', '[^/]+')}$`);
      if (regex.test(path)) return true;
    }
  }
  return false;
}

export const OLD_SITE_HOSTS = ['aromaiceland.com', 'www.aromaiceland.com'];

export interface NormalisedOldUrl {
  path: string;
  /** Problems that should be reported as warnings. */
  warnings: string[];
  /** Problems that make the URL unusable as a redirect source. */
  errors: string[];
}

/**
 * Turns an old Wix URL (absolute or path) into a Next.js redirect `source`
 * path: host, query and fragment are dropped, trailing slash removed. Purely
 * string based: nothing is fetched.
 */
export function normaliseOldUrl(input: string): NormalisedOldUrl {
  const warnings: string[] = [];
  const errors: string[] = [];
  let path = input.trim();
  if (/^https?:\/\//i.test(path)) {
    try {
      const url = new URL(path);
      if (!OLD_SITE_HOSTS.includes(url.hostname.toLowerCase())) {
        warnings.push(`host "${url.hostname}" is not the old site (${OLD_SITE_HOSTS.join(' / ')}); a redirect only works on this domain`);
      }
      if (url.search) warnings.push('query string dropped (Next.js redirect sources match the path only)');
      path = url.pathname;
    } catch {
      errors.push(`"${input}" is not a valid URL`);
      return { path: input, warnings, errors };
    }
  } else {
    const cut = path.search(/[?#]/);
    if (cut >= 0) {
      if (path[cut] === '?') warnings.push('query string dropped (Next.js redirect sources match the path only)');
      path = path.slice(0, cut);
    }
  }
  if (!path.startsWith('/')) path = `/${path}`;
  path = path.replace(/\/{2,}/g, '/');
  if (path.length > 1) path = path.replace(/\/+$/, '');
  if (path === '/') errors.push('the site root "/" cannot be redirected (it is handled by the locale middleware)');
  if (/[():*+?]/.test(path)) {
    errors.push(`"${path}" contains path-to-regexp characters ( ) : * + ? – escape them manually in redirects.json`);
  }
  return { path, warnings, errors };
}

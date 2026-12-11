import 'server-only';
import { cache } from 'react';
import { isSanityConfigured, publicEnv } from '@/lib/env';
import { productionContentProblems, serverEnv } from '@/lib/env.server';
import { withCategoryTree } from './category-tree';
import { e2eFixturesEnabled } from './e2e-fixtures-guard';
import { localProvider } from './local-provider';
import type { Category, ContentProvider, Locale, Product, SiteContent } from './types';

export type ProviderSelection = {
  contentSource: 'local' | 'sanity' | 'd1';
  sanityConfigured: boolean;
};

/**
 * Decide which provider to use. `d1` (the Cloudflare content database, Worker
 * `aromaiceland-web`) is used whenever requested and never touches Sanity. Sanity is only
 * used when explicitly requested AND configured; otherwise the site falls back to local
 * demonstration content.
 */
export function selectProviderName({ contentSource, sanityConfigured }: ProviderSelection): 'local' | 'sanity' | 'd1' {
  if (contentSource === 'd1') return 'd1';
  return contentSource === 'sanity' && sanityConfigured ? 'sanity' : 'local';
}

/**
 * Wrap a primary provider so that failures fall back to the local provider in
 * LOCAL development only. On every deployment (preview or production) errors
 * are re-thrown: silently serving repository fixtures instead of the owner's
 * Sanity content would be worse than a failed build. After a successful
 * build, Next.js keeps serving the last-known-good page when a background
 * revalidation fails, so a short Sanity outage does not take pages down.
 */
export function withFallback(
  primary: ContentProvider,
  fallback: ContentProvider,
  opts: { allowFallback: boolean; onFallback?: (method: string, error: unknown) => void },
): ContentProvider {
  const handler: ProxyHandler<ContentProvider> = {
    get(target, prop, receiver) {
      const value = Reflect.get(target, prop, receiver);
      if (typeof value !== 'function') return value;
      return async (...args: unknown[]) => {
        try {
          return await (value as (...a: unknown[]) => Promise<unknown>).apply(target, args);
        } catch (error) {
          if (!opts.allowFallback) throw error;
          opts.onFallback?.(String(prop), error);
          const fb = Reflect.get(fallback, prop) as (...a: unknown[]) => Promise<unknown>;
          return fb.apply(fallback, args);
        }
      };
    },
  };
  return new Proxy(primary, handler);
}

/** Local `next dev` on a developer machine only; never on Vercel. */
export function allowLocalFallback(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === 'development' && !env.VERCEL;
}

/** Site content the owner edits in Studio (everything except the catalog). */
export const SITE_METHODS = ['getSiteSettings', 'getNavigation', 'getHomePage', 'getPage', 'getFaqs', 'getAnnouncements'] as const;
type SiteMethod = (typeof SITE_METHODS)[number];

/**
 * The owner's Sanity content on top of the reviewed repository catalog.
 *
 * Used when the site runs with CONTENT_SOURCE=local and a Sanity project is configured:
 *  - Site content (settings, menu, footer, homepage, pages, FAQ, announcements) comes
 *    from the published Sanity documents when the given provider supplies it.
 *  - Categories (names, images, descriptions, order, parents, visibility, archive)
 *    come from Sanity.
 *  - Products the owner has APPROVED in Sanity (signed approval gate) replace or extend
 *    the reviewed repository catalog; unapproved Sanity products never appear.
 * Every Sanity read is cached by tag and refreshed by the revalidation webhook, so a
 * published change shows without a deployment. If Sanity cannot be read, the
 * repository content is used for that call.
 */
export function hybridProvider(
  local: ContentProvider,
  sanity: Pick<ContentProvider, 'getCategories' | 'getProducts'> & Partial<Pick<ContentProvider, SiteMethod>>,
  onError?: (method: string, error: unknown) => void,
): ContentProvider {
  const site: Partial<ContentProvider> = {};
  for (const m of SITE_METHODS) {
    const fromSanity = sanity[m] as ((...a: unknown[]) => Promise<unknown>) | undefined;
    if (!fromSanity) continue;
    (site as Record<string, unknown>)[m] = async (...args: unknown[]) => {
      try {
        return await fromSanity.apply(sanity, args);
      } catch (error) {
        onError?.(m, error);
        return (local[m] as (...a: unknown[]) => Promise<unknown>).apply(local, args);
      }
    };
  }
  const categories = cache(async (locale: Locale): Promise<Category[]> => {
    try {
      const live = await sanity.getCategories(locale);
      if (live.length > 0) return live;
    } catch (error) {
      onError?.('getCategories', error);
    }
    return local.getCategories(locale);
  });
  const products = cache(async (locale: Locale): Promise<Product[]> => {
    const repo = await local.getProducts(locale);
    let approved: Product[] = [];
    try {
      approved = await sanity.getProducts(locale);
    } catch (error) {
      onError?.('getProducts', error);
    }
    if (approved.length === 0) return repo;
    const bySlug = new Map(approved.map((p) => [p.slug, p]));
    return [...repo.map((p) => bySlug.get(p.slug) ?? p), ...approved.filter((p) => !repo.some((r) => r.slug === p.slug))];
  });
  return {
    ...local,
    ...site,
    name: 'local',
    getCategories: (locale) => categories(locale),
    getCategory: async (locale, slug) => (await categories(locale)).find((c) => c.slug === slug) ?? null,
    getProducts: (locale) => products(locale),
    getProduct: async (locale, slug) => (await products(locale)).find((p) => p.slug === slug) ?? null,
  };
}

export const getContent = cache(async (): Promise<SiteContent> => {
  // End-to-end test runs only (guarded: never on Vercel or the production site); see ./e2e-fixtures-guard.ts.
  if (e2eFixturesEnabled()) {
    const { fixtureProvider } = await import('./e2e-fixtures');
    return withCategoryTree(fixtureProvider(localProvider));
  }
  const name = selectProviderName({
    contentSource: serverEnv().CONTENT_SOURCE,
    sanityConfigured: isSanityConfigured,
  });
  if (name === 'd1') {
    // Read-only D1 repository; no Sanity client is created or called on this path.
    const { d1Provider } = await import('./d1-provider');
    return withCategoryTree(d1Provider);
  }
  if (name === 'local') {
    if (!isSanityConfigured) return withCategoryTree(localProvider);
    const { sanityProvider } = await import('./sanity-provider');
    return withCategoryTree(
      hybridProvider(localProvider, sanityProvider, (method, error) => console.warn(`[content] Sanity ${method} failed, using repository content`, error)),
    );
  }

  const problems = productionContentProblems(serverEnv(), publicEnv);
  if (problems.length > 0) {
    throw new Error(`[content] Production Sanity configuration incomplete: ${problems.join('; ')}`);
  }

  const { sanityProvider } = await import('./sanity-provider');
  return withCategoryTree(
    withFallback(sanityProvider, localProvider, {
      allowFallback: allowLocalFallback(),
      onFallback: (method, error) => console.warn(`[content] Sanity ${method} failed, using local demo content`, error),
    }),
  );
});

export type * from './types';

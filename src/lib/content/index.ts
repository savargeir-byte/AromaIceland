import 'server-only';
import { cache } from 'react';
import { isSanityConfigured, productionContentProblems, publicEnv, serverEnv } from '@/lib/env';
import { localProvider } from './local-provider';
import type { ContentProvider } from './types';

export type ProviderSelection = {
  contentSource: 'local' | 'sanity';
  sanityConfigured: boolean;
};

/**
 * Decide which provider to use. Sanity is only used when explicitly requested
 * AND configured; otherwise the site falls back to local demonstration content.
 */
export function selectProviderName({ contentSource, sanityConfigured }: ProviderSelection): 'local' | 'sanity' {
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

export const getContent = cache(async (): Promise<ContentProvider> => {
  const name = selectProviderName({
    contentSource: serverEnv().CONTENT_SOURCE,
    sanityConfigured: isSanityConfigured,
  });
  if (name === 'local') return localProvider;

  const problems = productionContentProblems(serverEnv(), publicEnv);
  if (problems.length > 0) {
    throw new Error(`[content] Production Sanity configuration incomplete: ${problems.join('; ')}`);
  }

  const { sanityProvider } = await import('./sanity-provider');
  return withFallback(sanityProvider, localProvider, {
    allowFallback: allowLocalFallback(),
    onFallback: (method, error) =>
      console.warn(`[content] Sanity ${method} failed, using local demo content`, error),
  });
});

export type * from './types';

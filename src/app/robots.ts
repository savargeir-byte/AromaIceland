import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { siteUrl } from '@/lib/env';
import { currentIndexing } from '@/lib/env.server';
import { requestIndexable } from '@/lib/seo-indexing';

/**
 * Crawlers that only collect model-training data (owner AI search policy, 2026-12-11). Search and
 * user-requested retrieval crawlers (Googlebot, Bingbot, OAI-SearchBot, ChatGPT-User, Claude-SearchBot,
 * Claude-User, PerplexityBot, Perplexity-User, Applebot) are not listed and follow the `*` rules.
 */
export const TRAINING_CRAWLERS = [
  'GPTBot',
  'ClaudeBot',
  'anthropic-ai',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
  'Bytespider',
  'meta-externalagent',
  'cohere-training-data-crawler',
] as const;

/**
 * Only an owner-approved production deployment with real CMS content may be crawled, and
 * only on its canonical host: workers.dev, preview URLs and any other host disallow
 * everything, even when they serve the production deployment.
 */
export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!requestIndexable(currentIndexing(), (await headers()).get('host'))) {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/studio', '/api/', '/is/leit', '/en/search', '/is/innkaupapoki', '/en/bag', '/is/pontun', '/en/checkout'],
      },
      { userAgent: [...TRAINING_CRAWLERS], disallow: '/' },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}

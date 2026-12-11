import type { MetadataRoute } from 'next';
import { headers } from 'next/headers';
import { siteUrl } from '@/lib/env';
import { currentIndexing } from '@/lib/env.server';
import { requestIndexable } from '@/lib/seo-indexing';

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
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}

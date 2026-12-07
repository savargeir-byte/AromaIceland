import type { MetadataRoute } from 'next';
import { isIndexable, siteUrl } from '@/lib/env';

/**
 * Only production with real CMS content may be crawled. Development, preview
 * and demonstration-content deployments disallow everything.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isIndexable()) {
    return { rules: [{ userAgent: '*', disallow: '/' }] };
  }
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/studio', '/api/', '/is/leit', '/en/search', '/is/innkaupapoki', '/en/bag'],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}

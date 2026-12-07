import type { MetadataRoute } from 'next';
import { isProduction, siteUrl } from '@/lib/env';

/** Only production may be crawled. Development and preview deployments disallow everything. */
export default function robots(): MetadataRoute.Robots {
  if (!isProduction) {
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

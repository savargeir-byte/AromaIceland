import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const isDev = process.env.NODE_ENV !== 'production';
const siteEnv = process.env.NEXT_PUBLIC_SITE_ENV ?? 'development';
const isProductionSite = siteEnv === 'production';
/** Same rule as indexingAllowed() in src/lib/env.ts: demo content is never indexable. */
const indexable =
  isProductionSite && process.env.CONTENT_SOURCE === 'sanity' && Boolean(process.env.NEXT_PUBLIC_SANITY_PROJECT_ID);
const analytics = process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER === 'plausible' && isProductionSite;

/**
 * Content Security Policy.
 * Static generation is used for every page, so per-request nonces are not
 * possible; inline scripts emitted by Next.js require 'unsafe-inline'. All
 * other sources are locked down to self + Sanity CDN.
 */
function siteCsp(): string {
  const script = ["'self'", "'unsafe-inline'", isDev && "'unsafe-eval'", analytics && 'https://plausible.io'];
  const connect = ["'self'", analytics && 'https://plausible.io', isDev && 'ws:'];
  return [
    "default-src 'self'",
    `script-src ${script.filter(Boolean).join(' ')}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://cdn.sanity.io",
    "font-src 'self' data:",
    // Optional hero background video is served by Sanity's file CDN.
    "media-src 'self' https://cdn.sanity.io",
    `connect-src ${connect.filter(Boolean).join(' ')}`,
    "frame-src 'none'",
    // Same-origin framing only: the Studio's Presentation tool (/studio) previews
    // pages in an iframe. Every other origin is still refused (clickjacking).
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    !isDev && 'upgrade-insecure-requests',
  ]
    .filter(Boolean)
    .join('; ');
}

/** Sanity Studio needs eval, websockets and the Sanity APIs. Scoped to /studio only. */
function studioCsp(): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://cdn.sanity.io https://*.sanity.io https://lh3.googleusercontent.com https://*.gravatar.com",
    "font-src 'self' data: https://design-system-static.sanity.io",
    "connect-src 'self' https://*.sanity.io wss://*.sanity.io https://*.api.sanity.io wss://*.api.sanity.io https://sanity-cdn.com https://*.sanity-cdn.com",
    "frame-src 'self' https://*.sanity.io",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "worker-src 'self' blob:",
  ].join('; ');
}

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-DNS-Prefetch-Control', value: 'on' },
  ...(isProductionSite ? [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }] : []),
  // Development, preview and demonstration-content deployments must never be indexed.
  ...(!indexable ? [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] : []),
];

type Redirect = { source: string; destination: string; permanent: boolean };

/** Old Wix URL → new URL map, produced by the migration tooling (content-import/redirects.json). */
function loadMigrationRedirects(): Redirect[] {
  const file = path.join(process.cwd(), 'content-import', 'redirects.json');
  if (!existsSync(file)) return [];
  const data: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(data)) throw new Error('content-import/redirects.json must be an array');
  return data.map((r, i) => {
    const ok =
      r &&
      typeof r.source === 'string' &&
      r.source.startsWith('/') &&
      typeof r.destination === 'string' &&
      typeof r.permanent === 'boolean';
    if (!ok) throw new Error(`Invalid redirect at index ${i} in content-import/redirects.json`);
    return { source: r.source, destination: r.destination, permanent: r.permanent };
  });
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Builds type-check only the deployed app; scripts/ and tests/ are checked by `npm run typecheck`
  // (tsconfig.json). Migration scripts may read local, git-ignored data that Vercel never has.
  typescript: { tsconfigPath: 'tsconfig.build.json' },
  images: {
    formats: ['image/avif', 'image/webp'],
    // Sanity CDN images carry query parameters (auto=format, w, q, crop), so `search`
    // is left open; the path is limited to this project's images.
    remotePatterns: [{ protocol: 'https', hostname: 'cdn.sanity.io', pathname: `/images/${process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i'}/**` }],
    qualities: [60, 75, 85],
    minimumCacheTTL: 60 * 60 * 24 * 30,
  },
  async headers() {
    return [
      { source: '/:path*', headers: [...securityHeaders, { key: 'Content-Security-Policy', value: siteCsp() }] },
      {
        source: '/studio/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: studioCsp() },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
      { source: '/api/:path*', headers: [{ key: 'Cache-Control', value: 'no-store' }] },
    ];
  },
  async redirects() {
    return loadMigrationRedirects();
  },
};

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');
export default withNextIntl(nextConfig);

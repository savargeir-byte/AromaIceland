import type { NextRequest } from 'next/server';
import createMiddleware from 'next-intl/middleware';
import { routing } from './i18n/routing';

const intl = createMiddleware(routing);

/** Cookie Next.js sets while draft mode (Sanity preview) is enabled. */
export const DRAFT_MODE_COOKIE = '__prerender_bypass';

export default function proxy(request: NextRequest) {
  const response = intl(request);
  // Draft previews must never be indexed or cached, even on the production domain.
  if (request.cookies.has(DRAFT_MODE_COOKIE)) {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    response.headers.set('Cache-Control', 'private, no-store');
  }
  return response;
}

export const config = {
  // Skip API routes, Sanity Studio, media files (incl. CMS uploads at /media/u/<key>), Next
  // internals, Vercel internals and files with an extension.
  matcher: ['/((?!api|studio|media/|_next|_vercel|.*\\..*).*)'],
};

import { cookies, draftMode } from 'next/headers';
import { NextResponse } from 'next/server';
import { createPreviewSession, PREVIEW_SESSION_COOKIE, PREVIEW_SESSION_SECONDS, verifyPreviewToken } from '@/lib/cms-signature';
import { serverEnv } from '@/lib/env';
import { normalizeSecret } from '@/lib/revalidate';
import { NOINDEX_HEADER_VALUE } from '@/lib/seo-indexing';

/**
 * Draft preview for the CMS editor on the D1 deployment (replaces Sanity's draft mode there).
 *
 * GET /api/cms/preview?token=<short-lived token signed with PREVIEW_SECRET>
 * (format in src/lib/cms-signature.ts). A valid token turns on Next.js draft mode plus an
 * HMAC-signed, one-hour session cookie and redirects to the previewed path. While both
 * are valid the D1 provider renders drafts, uncached; the proxy marks those responses
 * `noindex` and `no-store`. A forged, expired or over-long token is refused (401).
 */
const refused = (message: string, status: number) =>
  new Response(message, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': NOINDEX_HEADER_VALUE } });

export async function GET(request: Request) {
  const env = serverEnv();
  if (env.CONTENT_SOURCE !== 'd1') return refused('Not found', 404);
  const secret = normalizeSecret(env.PREVIEW_SECRET);
  const verdict = verifyPreviewToken(secret, new URL(request.url).searchParams.get('token'));
  if (!verdict.ok) return refused(verdict.reason === 'Preview is not configured' ? 'Draft preview is not configured.' : 'Invalid preview token.', verdict.reason === 'Preview is not configured' ? 503 : 401);

  (await draftMode()).enable();
  const exp = Math.floor(Date.now() / 1000) + PREVIEW_SESSION_SECONDS;
  (await cookies()).set(PREVIEW_SESSION_COOKIE, createPreviewSession(secret, exp), {
    httpOnly: true,
    secure: new URL(request.url).protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: PREVIEW_SESSION_SECONDS,
  });
  const response = NextResponse.redirect(new URL(verdict.path, request.url), 307);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', NOINDEX_HEADER_VALUE);
  return response;
}

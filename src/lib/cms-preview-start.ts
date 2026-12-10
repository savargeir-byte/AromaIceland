import { cookies, draftMode } from 'next/headers';
import { NextResponse } from 'next/server';
import { createPreviewSession, PREVIEW_SESSION_COOKIE, PREVIEW_SESSION_SECONDS } from '@/lib/cms-signature';
import { NOINDEX_HEADER_VALUE } from '@/lib/seo-indexing';

export const previewRefused = (message: string, status: number) =>
  new Response(message, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': NOINDEX_HEADER_VALUE } });

/**
 * Turns on Next.js draft mode plus the HMAC-signed, one-hour session cookie and redirects to the
 * previewed path (no-store, noindex). Shared by GET /api/cms/preview and GET /api/preview, after
 * their own token verification.
 */
export async function startPreview(request: Request, secret: string, path: string): Promise<Response> {
  (await draftMode()).enable();
  const exp = Math.floor(Date.now() / 1000) + PREVIEW_SESSION_SECONDS;
  (await cookies()).set(PREVIEW_SESSION_COOKIE, createPreviewSession(secret, exp), {
    httpOnly: true,
    secure: new URL(request.url).protocol === 'https:',
    sameSite: 'lax',
    path: '/',
    maxAge: PREVIEW_SESSION_SECONDS,
  });
  const response = NextResponse.redirect(new URL(path, request.url), 307);
  response.headers.set('Cache-Control', 'no-store');
  response.headers.set('X-Robots-Tag', NOINDEX_HEADER_VALUE);
  return response;
}

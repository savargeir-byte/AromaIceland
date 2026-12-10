import { cookies, draftMode } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';
import { PREVIEW_SESSION_COOKIE, safePreviewPath } from '@/lib/cms-signature';

/** Leaves the CMS draft preview and returns to the published page. */
export async function GET(request: NextRequest) {
  (await draftMode()).disable();
  (await cookies()).delete(PREVIEW_SESSION_COOKIE);
  const to = safePreviewPath(request.nextUrl.searchParams.get('redirect') ?? '') ?? '/is';
  const response = NextResponse.redirect(new URL(to, request.url));
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

import { draftMode } from 'next/headers';
import { NextResponse, type NextRequest } from 'next/server';

/** Leaves draft preview and returns to the published site. */
export async function GET(request: NextRequest) {
  (await draftMode()).disable();
  const to = request.nextUrl.searchParams.get('redirect') ?? '/is';
  // Only allow same-site relative redirects.
  const safe = to.startsWith('/') && !to.startsWith('//') ? to : '/is';
  return NextResponse.redirect(new URL(safe, request.url));
}

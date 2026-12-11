import { revalidateTag } from 'next/cache';
import { apiVersion, isSanityProjectConfigured, projectId } from '@/sanity/env';
import { TAGGED_TYPES, typeTags } from '@/lib/revalidate';
import { parseStudioRevalidateBody } from '@/lib/studio-revalidate';

/**
 * POST /api/studio-revalidate  { types: ["product", "category"] }
 * Authorization: Bearer <the signed-in Studio user's own Sanity token>
 *
 * Called by the Studio after bulk publish / unpublish / visibility changes so
 * the website updates at once even before (or without) the Sanity webhook.
 * The caller must be a member of this Sanity project (verified with Sanity's
 * /users/me using the caller's token). It only refreshes cache tags of known
 * content types; it never reads or writes content. Fails closed (401/503).
 */
export async function POST(request: Request) {
  const noStore = { 'Cache-Control': 'no-store' };
  if (!isSanityProjectConfigured) {
    return Response.json({ revalidated: false, message: 'Sanity is not configured.' }, { status: 503, headers: noStore });
  }
  const token = request.headers.get('authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return Response.json({ revalidated: false, message: 'Missing token.' }, { status: 401, headers: noStore });

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const types = parseStudioRevalidateBody(body, TAGGED_TYPES);
  if (!types) return Response.json({ revalidated: false, message: 'Invalid body.' }, { status: 400, headers: noStore });

  try {
    const me = await fetch(`https://${projectId}.api.sanity.io/v${apiVersion}/users/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    const user = me.ok ? ((await me.json()) as { id?: string }) : null;
    if (!user?.id) return Response.json({ revalidated: false, message: 'Not a project member.' }, { status: 401, headers: noStore });
  } catch {
    return Response.json({ revalidated: false, message: 'Sanity is temporarily unavailable.' }, { status: 503, headers: noStore });
  }

  for (const tag of types.flatMap(typeTags)) revalidateTag(tag, { expire: 0 });
  return Response.json({ revalidated: true, tags: types }, { headers: noStore });
}

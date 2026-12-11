import { unstable_rethrow } from 'next/navigation';
import { createClient } from 'next-sanity';
import { defineEnableDraftMode } from 'next-sanity/draft-mode';
import { serverEnv } from '@/lib/env.server';
import { apiVersion, dataset, isSanityProjectConfigured, projectId } from '@/sanity/env';

/**
 * Enables Next.js draft mode for Sanity's Presentation tool. next-sanity
 * validates a short-lived preview secret stored in the dataset, so only Studio
 * users with access can turn preview on. Requires SANITY_API_READ_TOKEN.
 */
export async function GET(request: Request) {
  const token = serverEnv().SANITY_API_READ_TOKEN;
  if (!isSanityProjectConfigured || !token) {
    return new Response('Draft preview is not configured.', { status: 503 });
  }
  const { GET: enable } = defineEnableDraftMode({
    client: createClient({ projectId, dataset, apiVersion, useCdn: false, token }),
  });
  try {
    return await enable(request);
  } catch (error) {
    // A valid secret ends in Next.js' redirect to the previewed page, which is
    // thrown as an internal error: let it through (it is not a failure).
    unstable_rethrow(error);
    // Sanity unreachable or the read token rejected: never fail open, never leak details.
    console.error('[draft-mode] could not validate the preview secret', error instanceof Error ? error.message : error);
    return new Response('Draft preview is temporarily unavailable.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}

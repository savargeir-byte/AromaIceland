import 'server-only';
import { createClient, type SanityClient } from 'next-sanity';
import { serverEnv } from '../lib/env';
import { apiVersion, dataset, isSanityProjectConfigured, projectId } from './env';

/**
 * Server-only Sanity clients.
 *
 * - `getSanityClient()` reads PUBLISHED content through the API CDN (token
 *   only if a private dataset requires it). Used by the content provider
 *   together with Next.js fetch tags.
 * - `getSanityPreviewClient()` reads DRAFTS with the server-side read token.
 *   It is only for a future draft-mode preview and must never be exposed to
 *   the browser (this module imports `server-only`).
 *
 * Clients are created lazily so importing this module never throws when no
 * project id is configured.
 */

let publishedClient: SanityClient | undefined;
let previewClient: SanityClient | undefined;

function assertConfigured(): void {
  if (!isSanityProjectConfigured) {
    throw new Error('Sanity is not configured: set NEXT_PUBLIC_SANITY_PROJECT_ID (see docs/SANITY_GUIDE.md).');
  }
}

export function getSanityClient(): SanityClient {
  assertConfigured();
  // With a PUBLIC dataset no token is needed. With a PRIVATE dataset the
  // optional server-side read token (Viewer role) is sent; the API CDN
  // supports authenticated requests. The token never leaves the server.
  const token = serverEnv().SANITY_API_READ_TOKEN || undefined;
  publishedClient ??= createClient({
    projectId,
    dataset,
    apiVersion,
    useCdn: true,
    perspective: 'published',
    stega: false,
    ...(token ? { token } : {}),
  });
  return publishedClient;
}

export function getSanityPreviewClient(): SanityClient {
  assertConfigured();
  const token = serverEnv().SANITY_API_READ_TOKEN;
  if (!token) {
    throw new Error('SANITY_API_READ_TOKEN is not set; draft preview is unavailable.');
  }
  previewClient ??= createClient({
    projectId,
    dataset,
    apiVersion,
    useCdn: false,
    token,
    perspective: 'drafts',
    stega: false,
  });
  return previewClient;
}

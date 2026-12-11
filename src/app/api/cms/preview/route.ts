import { previewRefused, startPreview } from '@/lib/cms-preview-start';
import { verifyPreviewToken } from '@/lib/cms-signature';
import { serverEnv } from '@/lib/env.server';
import { normalizeSecret } from '@/lib/revalidate';

/**
 * Draft preview for the CMS editor on the D1 deployment (replaces Sanity's draft mode there).
 *
 * GET /api/cms/preview?token=<short-lived token signed with PREVIEW_SECRET>
 * (format in src/lib/cms-signature.ts; the CMS's own link format is served by /api/preview). A valid
 * token turns on Next.js draft mode plus an HMAC-signed, one-hour session cookie and redirects to
 * the previewed path. While both are valid the D1 provider renders drafts, uncached; the proxy
 * marks those responses `noindex` and `no-store`. A forged, expired or over-long token is refused (401).
 */
export async function GET(request: Request) {
  const env = serverEnv();
  if (env.CONTENT_SOURCE !== 'd1') return previewRefused('Not found', 404);
  const secret = normalizeSecret(env.PREVIEW_SECRET);
  const verdict = verifyPreviewToken(secret, new URL(request.url).searchParams.get('token'));
  if (!verdict.ok) return previewRefused(verdict.reason === 'Preview is not configured' ? 'Draft preview is not configured.' : 'Invalid preview token.', verdict.reason === 'Preview is not configured' ? 503 : 401);
  return startPreview(request, secret, verdict.path);
}

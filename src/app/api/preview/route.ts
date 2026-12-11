import { previewRefused, startPreview } from '@/lib/cms-preview-start';
import { verifyCmsPreview } from '@/lib/cms-signature';
import { serverEnv } from '@/lib/env.server';
import { normalizeSecret } from '@/lib/revalidate';

/**
 * Draft preview link of the deployed CMS (AromeIce_CMS worker/lib/website.ts signedPreviewUrl):
 *   GET /api/preview?path=<site path>&exp=<unix seconds>&sig=<hex HMAC-SHA256(PREVIEW_SECRET, "preview\n<path>\n<exp>")>
 * exp at most 600 s ahead. Same effect as /api/cms/preview (draft mode, signed one-hour session
 * cookie, noindex, no-store); a forged, expired or over-long link is refused (401).
 */
export async function GET(request: Request) {
  const env = serverEnv();
  if (env.CONTENT_SOURCE !== 'd1') return previewRefused('Not found', 404);
  const secret = normalizeSecret(env.PREVIEW_SECRET);
  const q = new URL(request.url).searchParams;
  const verdict = verifyCmsPreview(secret, { path: q.get('path'), exp: q.get('exp'), sig: q.get('sig') });
  if (!verdict.ok) {
    const unconfigured = verdict.reason === 'Preview is not configured';
    return previewRefused(unconfigured ? 'Draft preview is not configured.' : 'Invalid preview link.', unconfigured ? 503 : 401);
  }
  return startPreview(request, secret, verdict.path);
}

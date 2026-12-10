import { mediaStore } from '@/lib/d1/binding';
import { mediaUploadResponse } from '@/lib/edge/media';

/**
 * CMS uploads at `/media/u/<key>`. On Cloudflare the Worker entry answers these before Next.js
 * (src/lib/edge/media.ts, same function); this route serves `next dev` / `next start`.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join('/');
  return mediaUploadResponse(await mediaStore(), key);
}

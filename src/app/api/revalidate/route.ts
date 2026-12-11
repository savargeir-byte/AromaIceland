import { createHmac } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import type { NextRequest } from 'next/server';
import { parseBody } from 'next-sanity/webhook';
import { handleCmsRevalidate } from '@/lib/cms-revalidate-handler';
import { serverEnv } from '@/lib/env.server';
import { isUnpublishedId, tagsForWebhook, webhookSecrets } from '@/lib/revalidate';

/**
 * Sanity webhook → on-demand revalidation.
 *
 * Configure in sanity.io/manage → API → Webhooks (see docs/SANITY_GUIDE.md):
 *   URL:        https://<site>/api/revalidate
 *   Method:     POST, Trigger on create / update / delete
 *   Filter:     !(_id in path("drafts.**"))   (published changes only)
 *   Projection: {_type, _id}
 *   Secret:     SANITY_REVALIDATE_SECRET, or the key derived from
 *               APPROVAL_SIGNING_SECRET (scripts/sanity/webhook-key.ts)
 *
 * The same URL also receives the signed CMS calls of the Cloudflare deployment (they carry an
 * X-CMS-Signature header and go to src/lib/cms-revalidate-handler.ts).
 *
 * Responses: 503 secret not configured · 401 bad signature · 400 bad payload ·
 * 200 { revalidated: true, tags }.
 */

type WebhookPayload = { _type?: unknown; _id?: unknown };

const TYPE_PATTERN = /^[A-Za-z0-9_.-]{1,100}$/;

const derive = (secret: string, label: string) => createHmac('sha256', secret).update(label).digest('base64url');

export async function POST(req: NextRequest) {
  if (req.headers.has('x-cms-signature')) return handleCmsRevalidate(req);
  const secrets = webhookSecrets(serverEnv(), derive);
  if (secrets.length === 0) {
    return Response.json({ revalidated: false, message: 'Revalidation secret is not configured' }, { status: 503 });
  }

  let parsed: Awaited<ReturnType<typeof parseBody<WebhookPayload>>> | null = null;
  try {
    for (const secret of secrets) {
      // Each attempt reads its own copy of the body; the consistency wait follows below, once.
      const attempt = await parseBody<WebhookPayload>(req.clone() as NextRequest, secret, false);
      parsed = attempt;
      if (attempt.isValidSignature === true) break;
    }
  } catch {
    return Response.json({ revalidated: false, message: 'Invalid request body' }, { status: 400 });
  }

  if (parsed?.isValidSignature !== true) {
    return Response.json({ revalidated: false, message: 'Invalid signature' }, { status: 401 });
  }

  const type = parsed.body?._type;
  if (typeof type !== 'string' || !TYPE_PATTERN.test(type)) {
    return Response.json({ revalidated: false, message: 'Missing _type in payload' }, { status: 400 });
  }

  // A draft save never changes the public site: skip the work (and the cost).
  if (isUnpublishedId(parsed.body?._id)) {
    return Response.json({ revalidated: false, message: 'Draft change ignored' });
  }

  // Wait for Content Lake eventual consistency so the refreshed pages read the new content.
  await new Promise((resolve) => setTimeout(resolve, 3000));

  // Targeted: only pages that read this document type are refreshed.
  // `expire: 0`: the next request fetches fresh content instead of serving
  // stale data, so the owner sees a published change on the first reload.
  const tags = tagsForWebhook(type);
  for (const tag of tags) revalidateTag(tag, { expire: 0 });

  return Response.json({ revalidated: true, tags, now: Date.now() });
}

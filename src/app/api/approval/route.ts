import { revalidateTag } from 'next/cache';
import { createClient } from 'next-sanity';
import { serverEnv } from '@/lib/env.server';
import { handleApprovalRequest, type ApprovalUser } from '@/lib/approval/handler';
import { apiVersion, dataset, isSanityProjectConfigured, projectId } from '@/sanity/env';

/**
 * POST /api/approval  { documentId, action: "approve" | "revoke" }
 * Authorization: Bearer <the administrator's own Sanity token>
 *
 * Verifies the caller is a project ADMINISTRATOR via the Sanity API, then signs
 * the current published content with APPROVAL_SIGNING_SECRET and writes the
 * approval with the server-only SANITY_API_WRITE_TOKEN. See docs/SANITY_GUIDE.md.
 */
export async function POST(request: Request) {
  const env = serverEnv();
  if (!isSanityProjectConfigured || !env.SANITY_API_WRITE_TOKEN) {
    return Response.json({ error: 'Sanity write access is not configured on the server.' }, { status: 503 });
  }
  const writeClient = createClient({
    projectId,
    dataset,
    apiVersion,
    token: env.SANITY_API_WRITE_TOKEN,
    useCdn: false,
    perspective: 'published',
  });

  let body: unknown = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }

  let result: Awaited<ReturnType<typeof handleApprovalRequest>>;
  try {
    result = await handleApprovalRequest(request.headers.get('authorization'), body, {
      secret: env.APPROVAL_SIGNING_SECRET,
      async verifyUser(token) {
        const res = await fetch(`https://${projectId}.api.sanity.io/v${apiVersion}/users/me`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!res.ok) return null;
        const me = (await res.json()) as { id?: string; name?: string; role?: string; roles?: { name?: string }[] };
        if (!me?.id) return null;
        const roles = [me.role, ...(me.roles ?? []).map((r) => r.name)].filter(Boolean);
        return { id: me.id, name: me.name ?? me.id, isAdministrator: roles.includes('administrator') } satisfies ApprovalUser;
      },
      async getDocument(id) {
        return writeClient.getDocument(id) as Promise<Record<string, unknown> | null>;
      },
      async writeApproval(id, type, approval) {
        const patch = writeClient.patch(id);
        if (approval) {
          patch.set(
            type === 'product'
              ? { approval, approvalStatus: 'approved' }
              : { approval, status: 'approved', approvedBy: approval.approvedBy, approvedAt: approval.approvedAt },
          );
        } else {
          patch.unset(['approval']).set(type === 'product' ? { approvalStatus: 'pending' } : { status: 'draft' });
        }
        await patch.commit({ autoGenerateArrayKeys: false });
      },
    });
  } catch (error) {
    // Sanity unreachable or rejected the server token: fail closed, without details.
    console.error('[approval] upstream error', error instanceof Error ? error.message : error);
    return Response.json({ error: 'Approval service is temporarily unavailable.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }

  if (result.status === 200) {
    revalidateTag('sanity', { expire: 0 });
  }
  return Response.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
}

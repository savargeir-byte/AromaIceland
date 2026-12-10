import { verifyApproval, type ApprovableType } from '@/lib/approval/approval';

/**
 * `d1-v1` approvals signed by the CMS (CMS repository docs/SECURITY.md section 6, db/SCHEMA.md
 * "Approval"): the same signing payload (`v1\n<id>\n<type>\n<contentHash>\n<approvedBy NFC>\n<approvedAt>`,
 * HMAC-SHA256 with APPROVAL_SIGNING_SECRET) and canonical JSON as the old website's `/api/approval`,
 * over the D1 substantive projection stored in `approval_source`. Only the shape of the source differs,
 * so the existing verifier checks both the signature and the hash of the stored source.
 *
 * That `approval_source` still matches the CURRENT columns is the database's job: `public_products`
 * requires `substantive_hash = approval_content_hash`, which the 0004 triggers clear on any
 * substantive edit.
 */
export function verifyD1V1Approval(args: {
  secret: string;
  id: string;
  type: ApprovableType;
  source: Record<string, unknown>;
  approval: { contentHash?: string; approvedBy?: string; approvedAt?: string; signature?: string };
}): boolean {
  return verifyApproval({ secret: args.secret, documentId: args.id, documentType: args.type, doc: args.source, approval: args.approval }).valid;
}

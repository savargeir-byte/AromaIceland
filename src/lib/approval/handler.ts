import { createApproval, publishedId, type ApprovableType, type ApprovalRecord } from './approval';

/**
 * Framework-independent approval request handling (unit-tested with fakes).
 * The route handler in src/app/api/approval/route.ts wires real dependencies.
 */

export interface ApprovalUser {
  id: string;
  name: string;
  isAdministrator: boolean;
}

export interface ApprovalDeps {
  secret: string | undefined;
  /** Verifies the caller's Sanity token and returns the user, or null when invalid. */
  verifyUser(token: string): Promise<ApprovalUser | null>;
  /** Reads the PUBLISHED document. */
  getDocument(id: string): Promise<Record<string, unknown> | null>;
  /** Writes the approval (or its removal) to the PUBLISHED document. */
  writeApproval(id: string, type: ApprovableType, approval: ApprovalRecord | null, user: ApprovalUser): Promise<void>;
  now?: () => Date;
}

export type ApprovalResponse = { status: number; body: Record<string, unknown> };

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

export async function handleApprovalRequest(
  authorization: string | null,
  rawBody: unknown,
  deps: ApprovalDeps,
): Promise<ApprovalResponse> {
  if (!deps.secret || deps.secret.length < 32) {
    return { status: 503, body: { error: 'Approval signing is not configured on the server.' } };
  }
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return { status: 401, body: { error: 'Missing bearer token.' } };

  const body = rawBody as { documentId?: unknown; action?: unknown } | null;
  const action = body?.action;
  const documentId = typeof body?.documentId === 'string' ? publishedId(body.documentId) : '';
  if (!ID_RE.test(documentId) || (action !== 'approve' && action !== 'revoke')) {
    return { status: 400, body: { error: 'Expected { documentId, action: "approve" | "revoke" }.' } };
  }

  const user = await deps.verifyUser(token);
  if (!user) return { status: 401, body: { error: 'Invalid or expired token.' } };
  if (!user.isAdministrator) return { status: 403, body: { error: 'Only project administrators can approve content.' } };

  const doc = await deps.getDocument(documentId);
  if (!doc) return { status: 404, body: { error: 'Published document not found. Publish it before approving.' } };

  let type: ApprovableType;
  if (doc._type === 'product') type = 'product';
  else if (doc._type === 'page' && doc.isLegal === true) type = 'page';
  else return { status: 422, body: { error: 'Only products and legal pages use approval.' } };

  if (action === 'revoke') {
    await deps.writeApproval(documentId, type, null, user);
    return { status: 200, body: { ok: true, documentId, action } };
  }

  const approval = createApproval({
    secret: deps.secret,
    documentId,
    documentType: type,
    doc,
    approvedBy: user.name || user.id,
    now: deps.now?.(),
  });
  await deps.writeApproval(documentId, type, approval, user);
  return { status: 200, body: { ok: true, documentId, action, contentHash: approval.contentHash, approvedAt: approval.approvedAt } };
}

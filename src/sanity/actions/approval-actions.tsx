import { useState } from 'react';
import { useClient, useCurrentUser, type DocumentActionComponent, type DocumentActionProps } from 'sanity';
import { apiVersion } from '../env';
import { isAdministrator } from '../schemaTypes/helpers';

/**
 * Studio actions that call the SERVER approval endpoint. The endpoint – not this
 * UI – verifies the administrator role and signs the approval, so hiding these
 * buttons from non-administrators is only a convenience.
 */

type Mode = 'approve' | 'revoke';

function useApprovalAction(props: DocumentActionProps, mode: Mode) {
  const user = useCurrentUser();
  const client = useClient({ apiVersion });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const published = props.published as Record<string, unknown> | null;
  const applicable =
    isAdministrator(user) && (props.type === 'product' || (props.type === 'page' && published?.isLegal === true));
  if (!applicable) return null;

  const hasApproval = Boolean((published?.approval as { signature?: string } | undefined)?.signature);
  if (mode === 'revoke' && !hasApproval) return null;

  return {
    label: mode === 'approve' ? (hasApproval ? 'Re-approve (server-verified)' : 'Approve (server-verified)') : 'Revoke approval',
    tone: mode === 'approve' ? ('positive' as const) : ('critical' as const),
    disabled: busy || !published || (mode === 'approve' && Boolean(props.draft)),
    title:
      mode === 'approve' && props.draft
        ? 'Publish the latest changes first – approval always applies to the published version.'
        : undefined,
    onHandle: async () => {
      const token = client.config().token;
      if (!token) {
        setMessage(
          'This Studio session has no API token available, so the server cannot verify your role. Use `npm run approve` (see docs/SANITY_GUIDE.md, section 7a "Approvals").',
        );
        return;
      }
      setBusy(true);
      try {
        const res = await fetch('/api/approval', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ documentId: props.id, action: mode }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setMessage(res.ok ? (mode === 'approve' ? 'Approved. The website will update shortly.' : 'Approval revoked.') : `Failed: ${data.error ?? res.status}`);
      } catch {
        setMessage('Network error – approval not changed.');
      } finally {
        setBusy(false);
      }
    },
    dialog: message
      ? {
          type: 'dialog' as const,
          header: mode === 'approve' ? 'Approval' : 'Revoke approval',
          content: message,
          onClose: () => {
            setMessage(null);
            props.onComplete();
          },
        }
      : null,
  };
}

export const ApproveAction: DocumentActionComponent = (props) => useApprovalAction(props, 'approve');
ApproveAction.displayName = 'ApproveAction';

export const RevokeApprovalAction: DocumentActionComponent = (props) => useApprovalAction(props, 'revoke');
RevokeApprovalAction.displayName = 'RevokeApprovalAction';

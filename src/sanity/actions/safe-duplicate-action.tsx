import { CopyIcon } from '@sanity/icons/Copy';
import { useState } from 'react';
import { useClient, type DocumentActionComponent } from 'sanity';
import { useRouter } from 'sanity/router';
import { apiVersion } from '../env';
import { sanitizeDuplicate } from '../lib/duplicate';

/**
 * Replaces Sanity's default "Duplicate" for products and pages. The copy is
 * created as a DRAFT without approval, approval status or slug, so a copy can
 * never appear on the website until an administrator approves it.
 */
export const SafeDuplicateAction: DocumentActionComponent = (props) => {
  const client = useClient({ apiVersion });
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const source = (props.draft ?? props.published) as Record<string, unknown> | null;

  return {
    label: busy ? 'Afrita…' : 'Afrita (án samþykkis)',
    icon: CopyIcon,
    disabled: busy || !source,
    title: 'Býr til drög að afriti. Afritið þarf nýja vefslóð og nýtt samþykki áður en það birtist.',
    onHandle: async () => {
      if (!source) return;
      setBusy(true);
      try {
        const id = `drafts.${crypto.randomUUID()}`;
        const copy = sanitizeDuplicate(source, id);
        await client.create(copy as { _id: string; _type: string });
        props.onComplete();
        router.navigateIntent('edit', { id: id.replace(/^drafts\./, ''), type: props.type });
      } finally {
        setBusy(false);
      }
    },
  };
};
SafeDuplicateAction.displayName = 'SafeDuplicateAction';
SafeDuplicateAction.action = 'duplicate';

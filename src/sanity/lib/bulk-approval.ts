/**
 * Bulk approval ("Samþykkja valdar") for administrators in the Vörur tool.
 *
 * Nothing is signed in the browser. Each selected product is sent, one at a
 * time, to POST /api/approval with the Studio user's own token; the server
 * re-checks that the user is a project administrator for EVERY request, signs
 * the published content and writes the approval. Hiding the button from
 * non-administrators is only convenience – the server is the gate.
 */
import type { CatalogItem } from './content-health';

export type BulkEligibility = { ok: true } | { ok: false; reason: string };

/** Mirrors the single "Samþykkja" action: only the PUBLISHED version, with no pending draft, can be approved. */
export function bulkApprovalEligibility(item: Pick<CatalogItem, 'archived' | 'approval' | 'publication' | 'needsReview'>): BulkEligibility {
  if (item.archived) return { ok: false, reason: 'Í geymslu' };
  if (item.approval === 'rejected') return { ok: false, reason: 'Hafnað – opnaðu vöruna til að fara yfir hana' };
  if (item.publication === 'draft') return { ok: false, reason: 'Ekki birt – smelltu á „Publish“ fyrst' };
  if (item.publication === 'changed') return { ok: false, reason: 'Óbirtar breytingar – birtu þær fyrst' };
  if (item.approval === 'approved' && !item.needsReview) return { ok: false, reason: 'Þegar samþykkt' };
  return { ok: true };
}

export interface BulkResult {
  id: string;
  ok: boolean;
  message: string;
}

type FetchLike = (input: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

const STATUS_MESSAGES: Record<number, string> = {
  401: 'Innskráning rann út – skráðu þig inn aftur',
  403: 'Aðeins stjórnendur geta samþykkt',
  404: 'Birt útgáfa fannst ekki – birtu vöruna fyrst',
  503: 'Samþykki er ekki uppsett á vefþjóninum',
};

/**
 * Approve the given published document ids sequentially. Stops early only if
 * the server says the user is not allowed (401/403) – the rest would fail too.
 */
export async function runBulkApproval(
  ids: readonly string[],
  token: string,
  onProgress: (done: number, result: BulkResult) => void,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<BulkResult[]> {
  const results: BulkResult[] = [];
  for (const id of ids) {
    let result: BulkResult;
    try {
      const res = await fetchImpl('/api/approval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ documentId: id, action: 'approve' }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      result = res.ok
        ? { id, ok: true, message: 'Samþykkt' }
        : { id, ok: false, message: STATUS_MESSAGES[res.status] ?? `Mistókst: ${data.error ?? res.status}` };
      results.push(result);
      onProgress(results.length, result);
      if (res.status === 401 || res.status === 403) {
        for (const rest of ids.slice(results.length)) {
          const skipped = { id: rest, ok: false, message: 'Sleppt – ekki heimild' };
          results.push(skipped);
          onProgress(results.length, skipped);
        }
        break;
      }
    } catch {
      result = { id, ok: false, message: 'Netvilla – ekki samþykkt' };
      results.push(result);
      onProgress(results.length, result);
    }
  }
  return results;
}

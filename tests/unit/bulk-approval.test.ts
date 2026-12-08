import { describe, expect, it, vi } from 'vitest';
import { bulkApprovalEligibility, runBulkApproval, type BulkResult } from '@/sanity/lib/bulk-approval';

// Local fixtures only – no Sanity dataset, no network (fetch is a fake).
const item = (over: Partial<Parameters<typeof bulkApprovalEligibility>[0]> = {}) => ({
  archived: false,
  approval: 'pending' as const,
  publication: 'published' as const,
  needsReview: true,
  ...over,
});

describe('bulkApprovalEligibility', () => {
  it('only allows published, unchanged, non-archived, non-rejected products that need approval', () => {
    expect(bulkApprovalEligibility(item())).toEqual({ ok: true });
    expect(bulkApprovalEligibility(item({ approval: 'approved', needsReview: true }))).toEqual({ ok: true });
    expect(bulkApprovalEligibility(item({ approval: 'approved', needsReview: false })).ok).toBe(false);
    expect(bulkApprovalEligibility(item({ publication: 'draft' })).ok).toBe(false);
    expect(bulkApprovalEligibility(item({ publication: 'changed' })).ok).toBe(false);
    expect(bulkApprovalEligibility(item({ archived: true })).ok).toBe(false);
    expect(bulkApprovalEligibility(item({ approval: 'rejected' })).ok).toBe(false);
  });
});

type Call = { url: string; headers: Record<string, string>; body: { documentId: string; action: string } };
const fakeFetch = (statusFor: (id: string) => number, calls: Call[]) =>
  vi.fn(async (url: string, init: { method: string; headers: Record<string, string>; body: string }) => {
    const body = JSON.parse(init.body) as Call['body'];
    calls.push({ url, headers: init.headers, body });
    const status = statusFor(body.documentId);
    return { ok: status === 200, status, json: async () => (status === 200 ? { ok: true } : { error: `server said ${status}` }) };
  });

describe('runBulkApproval', () => {
  it('posts each id separately with the user token and reports per-item results', async () => {
    const calls: Call[] = [];
    const progress: [number, BulkResult][] = [];
    const results = await runBulkApproval(
      ['product-a', 'product-b', 'product-c'],
      'user-token',
      (done, r) => progress.push([done, r]),
      fakeFetch((id) => (id === 'product-b' ? 404 : 200), calls),
    );
    expect(calls.map((c) => c.body)).toEqual([
      { documentId: 'product-a', action: 'approve' },
      { documentId: 'product-b', action: 'approve' },
      { documentId: 'product-c', action: 'approve' },
    ]);
    expect(calls.every((c) => c.url === '/api/approval' && c.headers.Authorization === 'Bearer user-token')).toBe(true);
    expect(results.map((r) => r.ok)).toEqual([true, false, true]);
    expect(results[1]!.message).toMatch(/Birt útgáfa fannst ekki/);
    expect(progress.map(([done]) => done)).toEqual([1, 2, 3]);
  });

  it('stops calling the server once it refuses the user (not an administrator)', async () => {
    const calls: Call[] = [];
    const results = await runBulkApproval(['p1', 'p2', 'p3'], 't', () => undefined, fakeFetch(() => 403, calls));
    expect(calls).toHaveLength(1);
    expect(results.map((r) => r.ok)).toEqual([false, false, false]);
    expect(results[0]!.message).toMatch(/Aðeins stjórnendur/);
    expect(results[2]!.message).toMatch(/Sleppt/);
  });

  it('reports network errors per item and continues', async () => {
    let n = 0;
    const flaky = vi.fn(async () => {
      n += 1;
      if (n === 1) throw new Error('offline');
      return { ok: true, status: 200, json: async () => ({ ok: true }) };
    });
    const results = await runBulkApproval(['p1', 'p2'], 't', () => undefined, flaky);
    expect(results).toEqual([
      { id: 'p1', ok: false, message: 'Netvilla – ekki samþykkt' },
      { id: 'p2', ok: true, message: 'Samþykkt' },
    ]);
  });
});

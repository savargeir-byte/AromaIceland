import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

describe('content safety net (CONTENT_SAFETY_NET_SECONDS)', () => {
  it('defaults to 10 minutes and accepts whole seconds from 60 to 86400', async () => {
    const { safetyNetSeconds } = await import('@/lib/content/sanity-provider');
    expect(safetyNetSeconds(undefined)).toBe(600);
    expect(safetyNetSeconds('')).toBe(600);
    expect(safetyNetSeconds('3600')).toBe(3600);
    expect(safetyNetSeconds('86400')).toBe(86_400);
    for (const bad of ['59', '86401', '0', '-5', '12.5', 'abc']) expect(safetyNetSeconds(bad)).toBe(600);
  });
});

import { describe, expect, it } from 'vitest';
import { badgeText } from '@/sanity/admin/order-count';
import { CMS_ORDER_SUMMARY_URL, CMS_ORDERS_URL, openCountFromSummary } from '@/sanity/lib/orders';
import { schemaTypes } from '@/sanity/schemaTypes';
import { composeTools, TOOL_ORDER } from '@/sanity/tools';
import nextConfig from '../../next.config';

/** M10.9 – Orders badge: the count comes from the CMS; orders are never Sanity documents (CMS D-005). */

describe('open-order count from the CMS summary', () => {
  it('reads `open` from GET /api/orders/summary', () => {
    expect(
      openCountFromSummary({
        counts: { new: 2, confirmed: 1, delivered: 9 },
        open: 3,
      }),
    ).toBe(3);
    expect(openCountFromSummary({ open: 0 })).toBe(0);
  });

  it('returns null (unknown, no badge number) for anything unexpected – never a made-up 0', () => {
    for (const body of [null, undefined, 'x', {}, { open: '3' }, { open: -1 }, { open: Number.NaN }, { error: 'unauthorized' }]) {
      expect(openCountFromSummary(body)).toBeNull();
    }
  });

  it('keeps the badge small', () => {
    expect(badgeText(3)).toBe('3');
    expect(badgeText(99)).toBe('99');
    expect(badgeText(100)).toBe('99+');
  });

  it('points at the production CMS by default', () => {
    expect(CMS_ORDERS_URL).toBe('https://cms.aromaiceland.is/orders');
    expect(CMS_ORDER_SUMMARY_URL).toBe('https://cms.aromaiceland.is/api/orders/summary');
  });
});

describe('orders stay out of Sanity', () => {
  it('registers no order document type', () => {
    expect(schemaTypes.some((t) => /order/i.test(t.name))).toBe(false);
  });

  it('has the Pantanir page right after the dashboard', () => {
    expect(TOOL_ORDER.slice(0, 3)).toEqual(['yfirlit', 'pantanir', 'vorur']);
    expect(composeTools([], { roles: [] }).map((t) => t.name)).toContain('pantanir');
  });

  it('lets only the Studio (not the public site) call the CMS', async () => {
    const rules = await nextConfig.headers!();
    const csp = (source: string) => rules.find((r) => r.source === source)?.headers.find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    expect(csp('/studio/:path*')).toMatch(/connect-src [^;]*https:\/\/cms\.aromaiceland\.is/);
    expect(csp('/:path*')).not.toContain('cms.aromaiceland.is');
  });
});

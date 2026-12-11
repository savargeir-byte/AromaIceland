// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { pendingKey, storedResult } from '@/lib/orders/persist';
import type { OrderResult } from '@/lib/orders/client';

const RESULT: OrderResult = {
  reference: 'AI-2026-000004',
  lines: [{ name: 'Lavender oil', qty: 2, unitPriceIsk: 1500, lineTotalIsk: 3000 }],
  deliveryIsk: 990,
  totalIsk: 3990,
  method: 'pickup',
};

beforeEach(() => sessionStorage.clear());

describe('checkout persistence (sessionStorage)', () => {
  it('keeps the confirmation and the pending key for 30 min, never personal data', () => {
    const t = 1_000_000;
    const leaky = { ...RESULT, customer: { name: 'Jón', email: 'jon@example.is' } } as OrderResult;
    storedResult.save({ result: leaky, note: 'Sótt í verslun' }, t);
    pendingKey.save('0b6f5a2e-8a1c-4f9e-9c3a-2d4e6f8a0b1c', t);
    expect(JSON.stringify({ ...sessionStorage })).not.toMatch(/jon@|Jón/);
    expect(storedResult.load(t + 29 * 60_000)).toEqual({ result: RESULT, note: 'Sótt í verslun' });
    expect(pendingKey.load(t + 60_000)).toBe('0b6f5a2e-8a1c-4f9e-9c3a-2d4e6f8a0b1c');
    expect(storedResult.load(t + 31 * 60_000)).toBeNull();
    expect(sessionStorage.length).toBe(1); // the expired result is removed
  });

  it('ignores corrupt or foreign entries', () => {
    sessionStorage.setItem('aroma:order-result', '{not json');
    sessionStorage.setItem('aroma:order-key', JSON.stringify({ at: Date.now(), value: 'x' }));
    expect(storedResult.load()).toBeNull();
    expect(pendingKey.load()).toBeNull();
    pendingKey.save('0b6f5a2e-8a1c-4f9e-9c3a-2d4e6f8a0b1c');
    pendingKey.clear();
    expect(pendingKey.load()).toBeNull();
  });
});

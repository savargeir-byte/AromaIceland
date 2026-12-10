import { describe, expect, it } from 'vitest';
import { allEligible, emptyValues, estimate, joinLines, validateForm } from '@/lib/orders/form';
import { parseOrderConfig } from '@/lib/orders/client';

const ok = { ...emptyValues, name: 'Jón Jónsson', email: 'jon@example.is', phone: '+354 777 2010', consent: true };
const products = [
  { id: 'p1', slug: 'a', title: 'A', price: 1000, salePrice: 800, availability: 'in_stock' },
  { id: 'p2', slug: 'b', title: 'B', price: 500, availability: 'out_of_stock' },
];

describe('checkout form helpers', () => {
  it('validates contact, consent and delivery-only address', () => {
    expect(validateForm(ok, 'pickup', 'x')).toEqual({});
    expect(validateForm({ ...ok, email: 'nope', phone: 'abc', consent: false }, 'pickup', 'x')).toEqual({ email: 'email', phone: 'phone', consent: 'consent' });
    expect(Object.keys(validateForm(ok, 'delivery', 'd'))).toEqual(['street', 'postcode', 'city']);
    expect(validateForm({ ...ok, street: 'Gata 1', postcode: '101', city: 'Reykjavík' }, 'delivery', 'd')).toEqual({});
    expect(validateForm({ ...ok, street: 'x', postcode: '1011', city: 'y' }, 'delivery', 'd').postcode).toBe('postcode');
    expect(validateForm(ok, null, null).option).toBe('required');
  });

  it('estimates with the sale price plus delivery and checks eligibility', () => {
    const lines = joinLines([{ slug: 'a', qty: 2 }, { slug: 'gone', qty: 1 }], products);
    expect(lines).toHaveLength(1);
    expect(estimate(lines, 990)).toEqual({ subtotal: 1600, deliveryIsk: 990, total: 2590 });
    expect(allEligible(lines, 5)).toBe(true);
    expect(allEligible(lines, 1)).toBe(false);
    expect(allEligible(joinLines([{ slug: 'b', qty: 1 }], products), 5)).toBe(false);
    expect(allEligible([], 5)).toBe(false);
  });

  it('parses the order config defensively', () => {
    expect(parseOrderConfig(null).enabled).toBe(false);
    expect(parseOrderConfig({ enabled: true, delivery: [], pickup: [] }).enabled).toBe(false);
    const l = { is: 'a', en: 'b' };
    const c = parseOrderConfig({
      enabled: true,
      delivery: [{ id: 'd', label: l, fee: { mode: 'fixed', priceIsk: 990 } }, { id: 'bad' }, { id: 'old', label: l, priceIsk: 5 }, { id: 'zero', label: l, fee: { mode: 'fixed', priceIsk: 0 } }],
      pickup: [{ id: 'p', label: l, fee: { mode: 'free', priceIsk: 7 }, note: { is: 'x', en: 'y' } }, { id: 'unset', label: l, fee: { mode: 'unset', priceIsk: 0 } }],
      maxQtyPerLine: 10,
      seller: { companyName: 'Testfélag ehf.', registrationId: '0000000000' },
    });
    expect(c).toMatchObject({ enabled: true, maxQtyPerLine: 10, seller: { companyName: 'Testfélag ehf.' } });
    expect(c.delivery.map((o) => o.fee)).toEqual([{ mode: 'fixed', priceIsk: 990 }]);
    expect(c.pickup).toHaveLength(1);
    expect(c.pickup[0]).toMatchObject({ fee: { mode: 'free', priceIsk: 0 }, note: { is: 'x' } });
    expect(parseOrderConfig({ enabled: true, delivery: [], pickup: [], seller: { companyName: '', registrationId: '1' } }).seller).toBeUndefined();
  });
});

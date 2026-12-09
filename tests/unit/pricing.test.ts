import { describe, expect, it } from 'vitest';
import { discountPercent, isSaleActive, isValidSalePrice, saleState } from '@/lib/content/pricing';

/** Neutral fixtures only – no real catalog data. */
const NOW = new Date('2027-03-15T12:00:00.000Z');
const base = { price: 10000, salePrice: 8000 };

describe('isValidSalePrice', () => {
  it('accepts a positive whole number strictly below a whole price', () => {
    expect(isValidSalePrice(10000, 8000)).toBe(true);
    expect(isValidSalePrice(10000, 1)).toBe(true);
    expect(isValidSalePrice(10000, 9999)).toBe(true);
  });
  it('rejects zero, negatives, decimals, equal or higher prices and missing values', () => {
    for (const sale of [0, -1, 7999.5, 10000, 12000, undefined, null, Number.NaN, '8000']) {
      expect(isValidSalePrice(10000, sale), String(sale)).toBe(false);
    }
    expect(isValidSalePrice(undefined, 8000)).toBe(false);
    expect(isValidSalePrice(10000.5, 8000)).toBe(false);
    expect(isValidSalePrice(0, 0)).toBe(false);
  });
});

describe('isSaleActive', () => {
  it('an unset switch counts as on (offers entered before the switch keep working)', () => {
    expect(isSaleActive(base, NOW)).toBe(true);
    expect(isSaleActive({ ...base, onSale: null }, NOW)).toBe(true);
    expect(isSaleActive({ ...base, onSale: true }, NOW)).toBe(true);
  });
  it('switching the sale off hides it even with a valid price and window', () => {
    expect(isSaleActive({ ...base, onSale: false }, NOW)).toBe(false);
    expect(saleState({ ...base, onSale: false }, NOW)).toBe('off');
  });
  it('needs a valid sale price', () => {
    expect(saleState({ price: 10000, onSale: true }, NOW)).toBe('no-sale-price');
    expect(saleState({ price: 10000, salePrice: 10000 }, NOW)).toBe('invalid-price');
    expect(saleState({ price: 10000, salePrice: 0 }, NOW)).toBe('invalid-price');
    expect(isSaleActive({ price: 10000, salePrice: 12000 }, NOW)).toBe(false);
  });
  it('start is inclusive, end is exclusive (to the millisecond)', () => {
    const start = '2027-03-15T12:00:00.000Z';
    expect(isSaleActive({ ...base, saleStart: start }, NOW)).toBe(true);
    expect(saleState({ ...base, saleStart: '2027-03-15T12:00:00.001Z' }, NOW)).toBe('scheduled');
    expect(isSaleActive({ ...base, saleEnd: '2027-03-15T12:00:00.001Z' }, NOW)).toBe(true);
    expect(saleState({ ...base, saleEnd: '2027-03-15T12:00:00.000Z' }, NOW)).toBe('ended');
    expect(saleState({ ...base, saleEnd: '2027-03-15T11:59:59.999Z' }, NOW)).toBe('ended');
  });
  it('respects a window with both dates and either date alone', () => {
    const win = { ...base, saleStart: '2027-03-01T00:00:00Z', saleEnd: '2027-04-01T00:00:00Z' };
    expect(isSaleActive(win, NOW)).toBe(true);
    expect(isSaleActive(win, new Date('2027-02-28T23:59:59Z'))).toBe(false);
    expect(isSaleActive(win, new Date('2027-04-01T00:00:00Z'))).toBe(false);
    expect(isSaleActive({ ...base, saleStart: '2027-01-01T00:00:00Z' }, NOW)).toBe(true);
    expect(isSaleActive({ ...base, saleEnd: '2027-01-01T00:00:00Z' }, NOW)).toBe(false);
  });
  it('treats empty date strings as unset and unparseable dates as closed', () => {
    expect(isSaleActive({ ...base, saleStart: '', saleEnd: '' }, NOW)).toBe(true);
    expect(saleState({ ...base, saleStart: 'not a date' }, NOW)).toBe('invalid-date');
    expect(saleState({ ...base, saleEnd: 'soon' }, NOW)).toBe('invalid-date');
  });
  it('accepts timezone offsets (Sanity stores UTC, editors may paste offsets)', () => {
    expect(isSaleActive({ ...base, saleEnd: '2027-03-15T12:30:00+00:30' }, NOW)).toBe(false);
    expect(isSaleActive({ ...base, saleEnd: '2027-03-15T12:30:00-00:30' }, NOW)).toBe(true);
  });
  it('defaults `now` to the current time', () => {
    expect(isSaleActive({ ...base, saleEnd: '2000-01-01T00:00:00Z' })).toBe(false);
    expect(isSaleActive({ ...base, saleStart: '2000-01-01T00:00:00Z' })).toBe(true);
  });
});

describe('discountPercent', () => {
  it('rounds to the nearest whole percent', () => {
    expect(discountPercent(10000, 8000)).toBe(20);
    expect(discountPercent(8000, 6400)).toBe(20);
    expect(discountPercent(4990, 3990)).toBe(20); // 20.04
    expect(discountPercent(3000, 1990)).toBe(34); // 33.67
    expect(discountPercent(1000, 995)).toBe(1); // 0.5 rounds up
    expect(discountPercent(10000, 9999)).toBe(0); // 0.01 – the UI then shows no percentage
    expect(discountPercent(10000, 1)).toBe(100); // 99.99
  });
  it('is 0 for anything that is not a valid sale', () => {
    expect(discountPercent(10000, 10000)).toBe(0);
    expect(discountPercent(10000, 12000)).toBe(0);
    expect(discountPercent(10000, undefined)).toBe(0);
    expect(discountPercent(0, 0)).toBe(0);
    expect(discountPercent(undefined, 100)).toBe(0);
  });
});

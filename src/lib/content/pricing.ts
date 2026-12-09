/**
 * Sale rules shared by the website (providers, product cards, offers) and the
 * Sanity Studio (pricing preview, validation). Pure and dependency-free: no
 * `@/` imports, so the Sanity CLI can load it through relative imports too.
 *
 * A sale is ACTIVE when all of the following hold:
 *  - `onSale !== false` (unset counts as on, so offers entered before the
 *    switch existed keep working),
 *  - `salePrice` is a positive whole number strictly below `price`,
 *  - there is no `saleStart`, or `now >= saleStart`,
 *  - there is no `saleEnd`, or `now < saleEnd`.
 *
 * An unparseable start or end date never activates a sale (fail closed).
 */

export interface SaleFields {
  price?: number | null;
  salePrice?: number | null;
  onSale?: boolean | null;
  /** ISO datetime. */
  saleStart?: string | null;
  /** ISO datetime. */
  saleEnd?: string | null;
}

/** Why a sale is or is not showing right now (used by the Studio preview). */
export type SaleState = 'active' | 'off' | 'no-sale-price' | 'invalid-price' | 'scheduled' | 'ended' | 'invalid-date';

const isWholeNumber = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/** Sale price is usable: a positive whole number strictly below a whole, positive regular price. */
export function isValidSalePrice(price: unknown, salePrice: unknown): boolean {
  return isWholeNumber(price) && isWholeNumber(salePrice) && salePrice > 0 && salePrice < price;
}

export function saleState(p: SaleFields, now: Date = new Date()): SaleState {
  if (p.onSale === false) return 'off';
  if (p.salePrice === undefined || p.salePrice === null) return 'no-sale-price';
  if (!isValidSalePrice(p.price, p.salePrice)) return 'invalid-price';
  const t = now.getTime();
  if (p.saleStart) {
    const start = Date.parse(p.saleStart);
    if (Number.isNaN(start)) return 'invalid-date';
    if (t < start) return 'scheduled';
  }
  if (p.saleEnd) {
    const end = Date.parse(p.saleEnd);
    if (Number.isNaN(end)) return 'invalid-date';
    if (t >= end) return 'ended';
  }
  return 'active';
}

export function isSaleActive(p: SaleFields, now: Date = new Date()): boolean {
  return saleState(p, now) === 'active';
}

/** Whole-percent discount, e.g. 8000 → 6400 is 20. Zero when the prices do not form a valid sale. */
export function discountPercent(price: unknown, salePrice: unknown): number {
  if (!isValidSalePrice(price, salePrice)) return 0;
  const p = price as number;
  return Math.round(((p - (salePrice as number)) / p) * 100);
}

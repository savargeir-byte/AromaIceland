import type { OrderResult } from './client';

/**
 * Checkout state that must survive a reload of /checkout, kept in sessionStorage (this tab only,
 * gone when it closes). Never personal data: the stored result holds the order reference, product
 * lines, totals and method (OrderResult has no name, e-mail, phone or address), the pending entry
 * only the idempotency key. Both expire after MAX_AGE_MS.
 *
 *  - pending key: a reload while an order is being sent, or a retry after a lost answer, reuses the
 *    key, so the orders API answers with the original order instead of creating a second one.
 *  - result: the confirmation (reference) is shown again after a reload instead of an empty bag.
 */

const RESULT = 'aroma:order-result';
const PENDING = 'aroma:order-key';
const MAX_AGE_MS = 30 * 60_000;

export interface StoredResult {
  result: OrderResult;
  /** Pickup note of the chosen option (shop information, not the customer's). */
  note?: string;
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function read<T>(key: string, valid: (v: unknown) => v is T, now = Date.now()): T | null {
  const s = storage();
  try {
    const raw = s?.getItem(key);
    if (!raw) return null;
    const { at, value } = JSON.parse(raw) as { at?: unknown; value?: unknown };
    if (typeof at === 'number' && now - at >= 0 && now - at < MAX_AGE_MS && valid(value)) return value;
    s?.removeItem(key);
  } catch {
    /* corrupt entry or storage blocked: nothing restored */
  }
  return null;
}

function write(key: string, value: unknown, now = Date.now()): void {
  try {
    storage()?.setItem(key, JSON.stringify({ at: now, value }));
  } catch {
    /* storage full or blocked: the in-memory state still works */
  }
}

function remove(key: string): void {
  try {
    storage()?.removeItem(key);
  } catch {
    /* ignore */
  }
}

const isKey = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f-]{36}$/i.test(v);

const isStoredResult = (v: unknown): v is StoredResult => {
  const r = (v as StoredResult | null)?.result;
  return (
    typeof r === 'object' &&
    r !== null &&
    typeof r.reference === 'string' &&
    Array.isArray(r.lines) &&
    typeof r.totalIsk === 'number' &&
    typeof r.deliveryIsk === 'number' &&
    (r.method === 'delivery' || r.method === 'pickup')
  );
};

export const pendingKey = {
  load: (now?: number) => read(PENDING, isKey, now),
  save: (key: string, now?: number) => write(PENDING, key, now),
  clear: () => remove(PENDING),
};

export const storedResult = {
  load: (now?: number) => read(RESULT, isStoredResult, now),
  /** Only the fields of OrderResult, so nothing else the API might add is ever stored. */
  save: ({ result, note }: StoredResult, now?: number) =>
    write(
      RESULT,
      {
        result: {
          reference: result.reference,
          lines: result.lines.map((l) => ({ name: l.name, qty: l.qty, unitPriceIsk: l.unitPriceIsk, lineTotalIsk: l.lineTotalIsk })),
          deliveryIsk: result.deliveryIsk,
          totalIsk: result.totalIsk,
          method: result.method,
        },
        ...(note ? { note } : {}),
      },
      now,
    ),
  clear: () => remove(RESULT),
};

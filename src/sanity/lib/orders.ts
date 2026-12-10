/**
 * Orders are NOT Sanity documents. They live only in the private orders
 * database behind the CMS Worker (CMS DECISIONS D-005 / D-023), so customer
 * data never reaches the public Sanity dataset. The Studio only shows how many
 * orders still need fulfilment and links to the CMS orders list.
 */

/** CMS origin (override with NEXT_PUBLIC_CMS_URL for staging). */
export const CMS_URL = (process.env.NEXT_PUBLIC_CMS_URL || 'https://cms.aromaiceland.is').replace(/\/+$/, '');

/** The CMS orders list (its own Google sign-in). */
export const CMS_ORDERS_URL = `${CMS_URL}/orders`;

/** Authenticated CMS endpoint: `{ counts, open }`, sent with the CMS session cookie. */
export const CMS_ORDER_SUMMARY_URL = `${CMS_URL}/api/orders/summary`;

/**
 * Number of orders that still need fulfilment, from the CMS summary.
 * `open` = new + confirmed + packed + shipped (delivered, cancelled and refunded are done).
 * Anything unexpected → null ("unknown"), never a made-up 0.
 */
export function openCountFromSummary(body: unknown): number | null {
  if (!body || typeof body !== 'object') return null;
  const open = (body as { open?: unknown }).open;
  return typeof open === 'number' && Number.isFinite(open) && open >= 0 ? Math.floor(open) : null;
}

/** Badge text: "99+" keeps the bubble small. */
export const badgeText = (n: number) => (n > 99 ? '99+' : String(n));

/** Opens the CMS orders list in a new tab (the Studio stays open). */
export function openCmsOrders() {
  window.open(CMS_ORDERS_URL, '_blank', 'noopener');
}

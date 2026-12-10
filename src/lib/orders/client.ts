/**
 * The ONLY module that talks to the CMS order API (decision D-023: the website never
 * writes orders itself; the browser calls the CMS Worker's public API). Browser-only.
 */

export const ORDER_API_BASE = (process.env.NEXT_PUBLIC_CMS_ORDER_API || 'https://cms.aromaiceland.is').replace(/\/+$/, '');

export type Loc = 'is' | 'en';
export interface LocalizedText {
  is: string;
  en: string;
}
export interface DeliveryOption {
  id: string;
  label: LocalizedText;
  priceIsk: number;
}
export interface PickupOption {
  id: string;
  label: LocalizedText;
  note?: LocalizedText;
}
export interface OrderConfig {
  enabled: boolean;
  delivery: DeliveryOption[];
  pickup: PickupOption[];
  maxQtyPerLine: number;
}

export interface OrderRequest {
  idempotencyKey: string;
  locale: Loc;
  items: { productId: string; slug: string; qty: number }[];
  customer: {
    name: string;
    email: string;
    phone: string;
    address?: { street: string; postcode: string; city: string };
  };
  fulfilment: { method: 'delivery' | 'pickup'; optionId: string };
  note?: string;
  consent: true;
  /** Honeypot: always an empty string from real users. */
  website: string;
  elapsedMs: number;
}

export interface OrderResult {
  reference: string;
  lines: { name: string; qty: number; unitPriceIsk: number; lineTotalIsk: number }[];
  deliveryIsk: number;
  totalIsk: number;
  method: 'delivery' | 'pickup';
}

export type OrderErrorCode = 'validation' | 'ordering_disabled' | 'product_unavailable' | 'rate_limited' | 'network' | 'server';

export class OrderError extends Error {
  constructor(
    readonly code: OrderErrorCode,
    readonly productIds: string[] = [],
  ) {
    super(code);
  }
}

const TIMEOUT_MS = 15_000;

async function request(path: string, init?: RequestInit): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${ORDER_API_BASE}${path}`, { ...init, signal: ctrl.signal, credentials: 'omit', cache: 'no-store' });
  } catch {
    throw new OrderError('network');
  } finally {
    clearTimeout(timer);
  }
}

const isText = (v: unknown): v is LocalizedText =>
  !!v && typeof v === 'object' && typeof (v as LocalizedText).is === 'string' && typeof (v as LocalizedText).en === 'string';

export function parseOrderConfig(data: unknown): OrderConfig {
  const d = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const delivery = (Array.isArray(d.delivery) ? d.delivery : []).filter(
    (o): o is DeliveryOption => !!o && typeof o.id === 'string' && isText(o.label) && Number.isFinite(o.priceIsk),
  );
  const pickup = (Array.isArray(d.pickup) ? d.pickup : []).filter(
    (o): o is PickupOption => !!o && typeof o.id === 'string' && isText(o.label),
  );
  const max = typeof d.maxQtyPerLine === 'number' && d.maxQtyPerLine > 0 ? Math.floor(d.maxQtyPerLine) : 99;
  return { enabled: d.enabled === true && (delivery.length > 0 || pickup.length > 0), delivery, pickup, maxQtyPerLine: max };
}

export async function fetchOrderConfig(): Promise<OrderConfig> {
  const res = await request('/api/public/order-config', { headers: { accept: 'application/json' } });
  if (!res.ok) throw new OrderError('server');
  try {
    return parseOrderConfig(await res.json());
  } catch {
    throw new OrderError('server');
  }
}

export async function submitOrder(body: OrderRequest): Promise<OrderResult> {
  const res = await request('/api/public/orders', {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    /* non-JSON body */
  }
  if (res.ok) {
    if (typeof data.reference !== 'string' || !Array.isArray(data.lines)) throw new OrderError('server');
    return data as unknown as OrderResult;
  }
  const ids = Array.isArray(data.productIds) ? data.productIds.filter((x): x is string => typeof x === 'string') : [];
  if (res.status === 429 || data.error === 'rate_limited') throw new OrderError('rate_limited');
  if (res.status === 403 || res.status === 503 || data.error === 'ordering_disabled') throw new OrderError('ordering_disabled');
  if (res.status === 409 || res.status === 422 || data.error === 'product_unavailable') throw new OrderError('product_unavailable', ids);
  if (res.status === 400) throw new OrderError('validation');
  throw new OrderError('server');
}

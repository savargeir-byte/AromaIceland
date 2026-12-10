/** Pure checkout helpers: validation, eligibility and the pre-submit estimate. */

import type { BagLine } from '@/lib/bag/bag';
import { effectivePrice } from '@/lib/catalog';

export interface FormValues {
  name: string;
  email: string;
  phone: string;
  street: string;
  postcode: string;
  city: string;
  note: string;
  consent: boolean;
}

export type Method = 'delivery' | 'pickup';
export type FieldKey = 'name' | 'email' | 'phone' | 'street' | 'postcode' | 'city' | 'option' | 'consent';
/** Message keys under checkout.errors. */
export type FieldError = 'required' | 'email' | 'phone' | 'postcode' | 'consent';

export const emptyValues: FormValues = { name: '', email: '', phone: '', street: '', postcode: '', city: '', note: '', consent: false };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateForm(v: FormValues, method: Method | null, optionId: string | null): Partial<Record<FieldKey, FieldError>> {
  const e: Partial<Record<FieldKey, FieldError>> = {};
  if (v.name.trim().length < 2) e.name = 'required';
  if (!v.email.trim()) e.email = 'required';
  else if (!EMAIL_RE.test(v.email.trim())) e.email = 'email';
  const digits = v.phone.replace(/\D/g, '');
  if (!v.phone.trim()) e.phone = 'required';
  else if (digits.length < 7 || digits.length > 15 || !/^[+\d\s()-]+$/.test(v.phone.trim())) e.phone = 'phone';
  if (!method || !optionId) e.option = 'required';
  if (method === 'delivery') {
    if (!v.street.trim()) e.street = 'required';
    if (!v.postcode.trim()) e.postcode = 'required';
    else if (!/^\d{3}$/.test(v.postcode.trim())) e.postcode = 'postcode';
    if (!v.city.trim()) e.city = 'required';
  }
  if (!v.consent) e.consent = 'consent';
  return e;
}

export interface EligibleProduct {
  id: string;
  slug: string;
  title: string;
  price: number;
  salePrice?: number;
  availability: string;
}

export interface CheckoutLine {
  product: EligibleProduct;
  qty: number;
}

/** Bag lines joined with catalog products (lines for unknown products are dropped). */
export function joinLines(lines: BagLine[], products: EligibleProduct[]): CheckoutLine[] {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  return lines.flatMap((l) => {
    const product = bySlug.get(l.slug);
    return product ? [{ product, qty: l.qty }] : [];
  });
}

/** A line can be ordered when the product is not sold out and the quantity is within the server limit. */
export function isEligible(line: CheckoutLine, maxQtyPerLine: number): boolean {
  return line.product.availability !== 'out_of_stock' && line.qty >= 1 && line.qty <= maxQtyPerLine;
}

export function allEligible(lines: CheckoutLine[], maxQtyPerLine: number): boolean {
  return lines.length > 0 && lines.every((l) => isEligible(l, maxQtyPerLine));
}

/** Display estimate only; the server recomputes and its summary is what the customer sees afterwards. */
export function estimate(lines: CheckoutLine[], deliveryIsk: number) {
  const subtotal = lines.reduce((s, l) => s + effectivePrice(l.product) * l.qty, 0);
  return { subtotal, deliveryIsk, total: subtotal + deliveryIsk };
}

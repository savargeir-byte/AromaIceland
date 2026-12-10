import type { ContactInfo } from '@/lib/content/types';

/**
 * Customer contact channels (M10.7). Pure and tolerant: the D1 `contactInfo` JSON may carry
 *   phone (display string), phoneE164 ("+3547772010"), whatsappNumber ("3547772010", digits only),
 *   whatsappEnabled (boolean; default true once a WhatsApp number is known).
 * Repository defaults carry the owner's number so the site shows it before D1 is updated.
 */
export const DEFAULT_CONTACT_PHONE = {
  display: '777 2010',
  e164: '+3547772010',
  whatsapp: '3547772010',
} as const;

export interface ContactChannels {
  /** Display string, e.g. "777 2010". */
  phoneDisplay: string;
  /** `tel:` href, or null when the number cannot be normalised. */
  telHref: string | null;
  /** E.164 number for structured data (`telephone`), or null. */
  e164: string | null;
  /** `https://wa.me/<digits>`, or null when WhatsApp is disabled or unknown. */
  whatsappHref: string | null;
}

const E164 = /^\+[1-9]\d{6,14}$/;
const DIGITS = /^[1-9]\d{6,14}$/;

/** "777 2010" -> "+3547772010"; "+354 777-2010" -> "+3547772010"; "00354..." -> "+354..."; unknown shapes -> null. */
export function toE164(phone: string): string | null {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (trimmed.startsWith('+')) return E164.test(`+${digits}`) ? `+${digits}` : null;
  if (digits.startsWith('00')) return E164.test(`+${digits.slice(2)}`) ? `+${digits.slice(2)}` : null;
  if (digits.length === 7) return `+354${digits}`;
  if (digits.length === 10 && digits.startsWith('354')) return `+${digits}`;
  return null;
}

export function resolveContactChannels(contact?: Partial<ContactInfo> | null): ContactChannels {
  const phone = contact?.phone?.trim();
  const display = phone || DEFAULT_CONTACT_PHONE.display;
  const explicit = contact?.phoneE164?.trim();
  const e164 = explicit && E164.test(explicit) ? explicit : phone ? toE164(phone) : DEFAULT_CONTACT_PHONE.e164;

  const wa = contact?.whatsappNumber?.replace(/\D/g, '');
  const enabled = contact?.whatsappEnabled !== false;
  let whatsapp: string | null = null;
  if (wa && DIGITS.test(wa)) whatsapp = wa;
  else if (!phone) whatsapp = DEFAULT_CONTACT_PHONE.whatsapp;
  else if (contact?.whatsappEnabled === true && e164) whatsapp = e164.slice(1);

  return {
    phoneDisplay: display,
    telHref: e164 ? `tel:${e164}` : null,
    e164,
    whatsappHref: enabled && whatsapp ? `https://wa.me/${whatsapp}` : null,
  };
}

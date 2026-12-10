import { describe, expect, it } from 'vitest';
import { DEFAULT_CONTACT_PHONE, resolveContactChannels, toE164 } from '@/lib/contact';
import { mapContactInfo } from '@/lib/content/mappers';
import { privacyDraft } from '@/data/legal/drafts';

describe('contact channels (M10.7)', () => {
  it('defaults carry the owner number so the site shows it before D1 is updated', () => {
    const c = resolveContactChannels(undefined);
    expect(c).toEqual({ phoneDisplay: '777 2010', telHref: 'tel:+3547772010', e164: '+3547772010', whatsappHref: 'https://wa.me/3547772010' });
    expect(resolveContactChannels({ verified: false })).toEqual(c);
    expect(DEFAULT_CONTACT_PHONE.display).toBe('777 2010');
  });

  it('uses explicit phoneE164 and whatsappNumber from D1', () => {
    const c = resolveContactChannels({ verified: true, phone: '777 2010', phoneE164: '+3547772010', whatsappNumber: '3547772010' });
    expect(c.telHref).toBe('tel:+3547772010');
    expect(c.whatsappHref).toBe('https://wa.me/3547772010');
  });

  it('derives tel: from a 7-digit Icelandic number and from +354 formats', () => {
    expect(toE164('777 2010')).toBe('+3547772010');
    expect(toE164('7772010')).toBe('+3547772010');
    expect(toE164('+354 777-2010')).toBe('+3547772010');
    expect(toE164('00354 777 2010')).toBe('+3547772010');
    expect(toE164('3547772010')).toBe('+3547772010');
    expect(toE164('call me')).toBeNull();
    expect(toE164('12')).toBeNull();
  });

  it('ignores a malformed phoneE164 and falls back to the display number', () => {
    expect(resolveContactChannels({ verified: true, phone: '777 2010', phoneE164: 'abc' }).telHref).toBe('tel:+3547772010');
  });

  it('WhatsApp: disabled flag hides it, digits-only is enforced, other phone needs an explicit number or flag', () => {
    expect(resolveContactChannels({ verified: true, whatsappNumber: '3547772010', whatsappEnabled: false }).whatsappHref).toBeNull();
    expect(resolveContactChannels({ verified: true, whatsappNumber: '+354 777 2010' }).whatsappHref).toBe('https://wa.me/3547772010');
    expect(resolveContactChannels({ verified: true, whatsappNumber: 'x' }).whatsappHref).toBe('https://wa.me/3547772010');
    expect(resolveContactChannels({ verified: true, phone: '555 1234' }).whatsappHref).toBeNull();
    expect(resolveContactChannels({ verified: true, phone: '555 1234', whatsappEnabled: true }).whatsappHref).toBe('https://wa.me/3545551234');
    expect(resolveContactChannels({ verified: true, phone: '555 1234', whatsappNumber: '3545551234' }).whatsappHref).toBe('https://wa.me/3545551234');
  });

  it('mapper carries the channel keys even while the record is unverified, and nothing else', () => {
    expect(mapContactInfo({ verified: false, email: 'x@example.invalid', phone: '777 2010', whatsappEnabled: false })).toEqual({
      verified: false,
      phone: '777 2010',
      whatsappEnabled: false,
    });
    expect(mapContactInfo({ verified: true, phone: ' 777 2010 ', phoneE164: '+3547772010', whatsappNumber: '3547772010' })).toMatchObject({
      verified: true,
      phoneE164: '+3547772010',
      whatsappNumber: '3547772010',
    });
    expect(mapContactInfo(null)).toEqual({ verified: false });
  });
});

describe('business e-mail addresses (M10.11)', () => {
  const emails = { email: 'info@aromaiceland.is', salesEmail: 'sales@aromaiceland.is', ordersEmail: 'orders@aromaiceland.is', supportEmail: 'support@aromaiceland.is', noreplyEmail: 'noreply@aromaiceland.is' };

  it('maps the department addresses only for a verified record', () => {
    expect(mapContactInfo({ verified: true, ...emails })).toMatchObject(emails);
    const hidden = mapContactInfo({ verified: false, ...emails });
    for (const k of Object.keys(emails)) expect(hidden).not.toHaveProperty(k);
  });

  it('fills the privacy contact placeholders and leaves the unknown ones for the owner', () => {
    for (const locale of ['is', 'en'] as const) {
      const text = JSON.stringify(privacyDraft(locale, { analytics: false, email: 'info@aromaiceland.is', phone: '777 2010' }));
      expect(text).toContain('info@aromaiceland.is');
      expect(text).toContain('777 2010');
      expect(text).not.toMatch(/\[(netfang|email|sími|phone)\]/);
      expect(text).toMatch(/\[(kennitala)\]/);
    }
  });
});

import { describe, expect, it } from 'vitest';
import type { Product } from '@/lib/content/types';
import { absoluteImageUrl, gtinProperty, merchantListingJsonLd, parseMerchantPolicy, validSku } from '@/lib/structured-data/merchant-listing';

const SITE = 'https://aromaiceland.is';
const product = (over: Partial<Product> = {}): Product => ({
  id: 'product-a-very-long-internal-record-identifier-that-is-not-a-sku',
  slug: 'amyl-pocket',
  title: 'Amyl Pocket',
  shortDescription: 'Short',
  description: [],
  price: 6000,
  availability: 'in_stock',
  categorySlugs: [],
  images: [{ url: '/media/u/m/abc/orig.jpg', alt: '' }, { alt: 'generated art' }],
  featured: false,
  isNew: false,
  publishedAt: '2026-01-01',
  isDemo: false,
  merchantListing: 'eligible',
  seo: {},
  ...over,
});
const build = (p: Product, policy: Parameters<typeof merchantListingJsonLd>[0]['policy'] = null, url = `${SITE}/is/vorur/${p.slug}`) =>
  merchantListingJsonLd({ product: p, price: p.price, availability: 'https://schema.org/InStock', url, siteUrl: SITE, policy });

const fullPolicy = parseMerchantPolicy({
  country: 'IS',
  returns: { category: 'finite', days: 14, method: 'mail', fees: 'customer' },
  delivery: { active: true, feeMode: 'fixed', priceIsk: 1200 },
  shipping: { handlingMinDays: 0, handlingMaxDays: 1, transitMinDays: 1, transitMaxDays: 3 },
});

describe('merchant listing structured data', () => {
  it('uses absolute HTTPS image URLs of the real media, never placeholders or the record id as SKU', () => {
    const ld = build(product())!;
    expect(ld.image).toEqual([`${SITE}/media/u/m/abc/orig.jpg`]);
    expect(ld).not.toHaveProperty('sku');
    expect(absoluteImageUrl('http://x.test/a.jpg', SITE)).toBeUndefined();
    expect(absoluteImageUrl('//x.test/a.jpg', SITE)).toBeUndefined();
  });

  it('emits nothing without a real image, for demo, unreviewed or excluded products, or a zero price', () => {
    expect(build(product({ images: [{ alt: 'art only' }] }))).toBeNull();
    expect(build(product({ isDemo: true }))).toBeNull();
    expect(build(product({ merchantListing: 'review' }))).toBeNull();
    expect(build(product({ merchantListing: undefined }))).toBeNull();
    expect(build(product({ merchantListing: 'excluded' }))).toBeNull();
    expect(build(product({ price: 0 }))).toBeNull();
  });

  it('validates identifiers and omits invalid ones', () => {
    expect(validSku('AI-123')).toBe('AI-123');
    expect(validSku('x'.repeat(51))).toBeUndefined();
    expect(validSku('has space')).toBeUndefined();
    expect(gtinProperty('4006381333931')).toEqual({ key: 'gtin13', value: '4006381333931' });
    expect(gtinProperty('4006381333932')).toBeUndefined();
    expect(gtinProperty('96385074')).toEqual({ key: 'gtin8', value: '96385074' });
    expect(gtinProperty('12345')).toBeUndefined();
    const ld = build(product({ sku: 'AI-123', gtin: '4006381333931', mpn: 'M-1', brand: 'Rush' }))!;
    expect(ld).toMatchObject({ sku: 'AI-123', gtin13: '4006381333931', mpn: 'M-1', brand: { '@type': 'Brand', name: 'Rush' } });
    expect(build(product({ gtin: '4006381333932' }))).not.toHaveProperty('gtin13');
  });

  it('marks adult products and builds the offer with shipping and returns only when configured', () => {
    expect(build(product({ merchantListing: 'adult' }))).toHaveProperty('hasAdultConsideration', 'https://schema.org/SexualContentConsideration');
    const bare = build(product())!.offers as Record<string, unknown>;
    expect(bare).not.toHaveProperty('shippingDetails');
    expect(bare).not.toHaveProperty('hasMerchantReturnPolicy');
    for (const locale of ['is', 'en'] as const) {
      const url = `${SITE}/${locale}/${locale === 'is' ? 'vorur' : 'products'}/amyl-pocket`;
      const offer = build(product(), fullPolicy, url)!.offers as Record<string, unknown>;
      expect(offer.url).toBe(url);
      expect(offer).toMatchObject({
        priceCurrency: 'ISK',
        price: 6000,
        shippingDetails: {
          shippingRate: { value: 1200, currency: 'ISK' },
          shippingDestination: { addressCountry: 'IS' },
          deliveryTime: { handlingTime: { minValue: 0, maxValue: 1 }, transitTime: { minValue: 1, maxValue: 3 } },
        },
        hasMerchantReturnPolicy: {
          applicableCountry: 'IS',
          returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
          merchantReturnDays: 14,
          returnMethod: 'https://schema.org/ReturnByMail',
          returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility',
        },
      });
    }
  });

  it('drops incomplete policy parts instead of assuming values', () => {
    expect(parseMerchantPolicy(null)).toBeNull();
    expect(parseMerchantPolicy({ country: 'IS', returns: { category: 'finite' } })).toBeNull();
    expect(parseMerchantPolicy({ country: 'IS', delivery: { active: true, feeMode: 'fixed', priceIsk: 1200 } })).toBeNull();
    expect(parseMerchantPolicy({ country: 'IS', delivery: { active: true, feeMode: 'unset' }, shipping: { handlingMinDays: 0, handlingMaxDays: 1, transitMinDays: 1, transitMaxDays: 3 } })).toBeNull();
    expect(parseMerchantPolicy({ country: 'IS', delivery: { active: false, feeMode: 'free' }, shipping: { handlingMinDays: 0, handlingMaxDays: 1, transitMinDays: 1, transitMaxDays: 3 } })).toBeNull();
    expect(parseMerchantPolicy({ country: 'DE', returns: { category: 'not_permitted' } })).toBeNull();
    expect(parseMerchantPolicy({ country: 'IS', returns: { category: 'not_permitted' } })).toEqual({ returns: { country: 'IS', category: 'not_permitted' } });
  });
});

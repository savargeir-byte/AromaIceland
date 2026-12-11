import type { MerchantPolicy, Product } from '@/lib/content/types';

/**
 * Product structured data for Google merchant listings (developers.google.com/search/docs/appearance/
 * structured-data/merchant-listing, reviewed 2026-12-11). Built only from verified CMS data:
 *
 *  - Only products the owner marked eligible in the CMS (`merchantListing` 'eligible' or 'adult') get
 *    markup. 'review' (the default) and 'excluded' get none, so restricted or unreviewed products never
 *    appear in merchant listing enhancements. Demo records and products without a real image or a price
 *    above zero get none either: there is never a placeholder image.
 *  - Images are absolute HTTPS URLs on the site (Google needs crawlable URLs; the media path is relative).
 *  - `sku`, `gtin*`, `mpn` and `brand` come from the product's CMS fields; an invalid value is omitted,
 *    never replaced (the internal record id is not a SKU).
 *  - `shippingDetails` and `hasMerchantReturnPolicy` come from the CMS merchant policy and are emitted
 *    only when complete (Google requires delivery times for shipping; nothing is assumed).
 */

/** Google: one value, no whitespace, ASCII recommended; the Search Console limit is 50 characters. */
export const SKU_PATTERN = /^[\x21-\x7E]{1,50}$/;
const TEXT_MAX = 70;

export function validSku(v: string | undefined): string | undefined {
  return v && SKU_PATTERN.test(v) ? v : undefined;
}

/** GTIN-8/12/13/14 with a correct GS1 check digit; the schema.org property matches the length. */
export function gtinProperty(v: string | undefined): { key: 'gtin8' | 'gtin12' | 'gtin13' | 'gtin14'; value: string } | undefined {
  if (!v || !/^(\d{8}|\d{12}|\d{13}|\d{14})$/.test(v)) return undefined;
  const digits = [...v].map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  if ((10 - (sum % 10)) % 10 !== check) return undefined;
  return { key: `gtin${v.length}` as 'gtin8' | 'gtin12' | 'gtin13' | 'gtin14', value: v };
}

function validText(v: string | undefined): string | undefined {
  const t = v?.trim();
  return t && t.length <= TEXT_MAX && !/[\u0000-\u001F\u007F]/.test(t) ? t : undefined;
}

/** Absolute HTTPS image URL: site-relative paths are resolved on the site; anything else is dropped. */
export function absoluteImageUrl(url: string | undefined, siteUrl: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/') && !url.startsWith('//')) return siteUrl.replace(/\/+$/, '') + url;
  return url.startsWith('https://') ? url : undefined;
}

const RETURN_CATEGORY = {
  finite: 'https://schema.org/MerchantReturnFiniteReturnWindow',
  not_permitted: 'https://schema.org/MerchantReturnNotPermitted',
  unlimited: 'https://schema.org/MerchantReturnUnlimitedWindow',
} as const;
const RETURN_METHOD = { mail: 'https://schema.org/ReturnByMail', store: 'https://schema.org/ReturnInStore', kiosk: 'https://schema.org/ReturnAtKiosk' } as const;
const RETURN_FEES = { free: 'https://schema.org/FreeReturn', customer: 'https://schema.org/ReturnFeesCustomerResponsibility' } as const;

function returnPolicy(r: MerchantPolicy['returns']): Record<string, unknown> | undefined {
  if (!r) return undefined;
  const out: Record<string, unknown> = {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: r.country,
    returnPolicyCategory: RETURN_CATEGORY[r.category],
  };
  if (r.category === 'finite') out.merchantReturnDays = r.days;
  if (r.category !== 'not_permitted') {
    if (r.method) out.returnMethod = RETURN_METHOD[r.method];
    if (r.fees) out.returnFees = RETURN_FEES[r.fees];
  }
  return out;
}

function shippingDetails(s: MerchantPolicy['shipping']): Record<string, unknown> | undefined {
  if (!s) return undefined;
  const days = (min: number, max: number) => ({ '@type': 'QuantitativeValue', minValue: min, maxValue: max, unitCode: 'DAY' });
  return {
    '@type': 'OfferShippingDetails',
    shippingRate: { '@type': 'MonetaryAmount', value: s.rateIsk, currency: 'ISK' },
    shippingDestination: { '@type': 'DefinedRegion', addressCountry: s.country },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: days(s.handlingDays[0], s.handlingDays[1]),
      transitTime: days(s.transitDays[0], s.transitDays[1]),
    },
  };
}

export function merchantListingJsonLd(args: {
  product: Product;
  price: number;
  availability: string;
  url: string;
  siteUrl: string;
  policy: MerchantPolicy | null;
}): Record<string, unknown> | null {
  const { product, price, policy } = args;
  if (product.isDemo || product.previewUnapproved) return null;
  if (product.merchantListing !== 'eligible' && product.merchantListing !== 'adult') return null;
  if (!(Number.isFinite(price) && price > 0)) return null;
  const images = [...new Set(product.images.map((i) => absoluteImageUrl(i.url, args.siteUrl)).filter((u): u is string => Boolean(u)))];
  if (!images.length) return null;

  const sku = validSku(product.sku);
  const gtin = gtinProperty(product.gtin);
  const mpn = validText(product.mpn);
  const brand = validText(product.brand);
  const returns = returnPolicy(policy?.returns);
  const shipping = shippingDetails(policy?.shipping);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    ...(product.shortDescription ? { description: product.shortDescription } : {}),
    image: images,
    ...(sku ? { sku } : {}),
    ...(gtin ? { [gtin.key]: gtin.value } : {}),
    ...(mpn ? { mpn } : {}),
    ...(brand ? { brand: { '@type': 'Brand', name: brand } } : {}),
    ...(product.merchantListing === 'adult' ? { hasAdultConsideration: 'https://schema.org/SexualContentConsideration' } : {}),
    offers: {
      '@type': 'Offer',
      url: args.url,
      priceCurrency: 'ISK',
      price,
      availability: args.availability,
      itemCondition: 'https://schema.org/NewCondition',
      ...(shipping ? { shippingDetails: shipping } : {}),
      ...(returns ? { hasMerchantReturnPolicy: returns } : {}),
    },
  };
}

/**
 * The CMS merchant policy (settings key `merchantPolicy`) in its public shape, or null. Every part is
 * validated; an incomplete part is dropped rather than completed with assumptions.
 */
export function parseMerchantPolicy(raw: unknown): MerchantPolicy | null {
  if (!raw || typeof raw !== 'object') return null;
  const v = raw as Record<string, unknown>;
  const country = v.country === 'IS' ? 'IS' : null;
  if (!country) return null;
  const int = (x: unknown, min: number, max: number) => (typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max ? x : null);
  const out: MerchantPolicy = {};

  const r = v.returns as Record<string, unknown> | null | undefined;
  if (r && typeof r === 'object' && (r.category === 'finite' || r.category === 'not_permitted' || r.category === 'unlimited')) {
    const days = int(r.days, 1, 365);
    if (r.category !== 'finite' || days !== null) {
      out.returns = { country, category: r.category };
      if (r.category === 'finite') out.returns.days = days!;
      if (r.method === 'mail' || r.method === 'store' || r.method === 'kiosk') out.returns.method = r.method;
      if (r.fees === 'free' || r.fees === 'customer') out.returns.fees = r.fees;
    }
  }

  // Shipping: the delivery option as configured for checkout (mirrored by the CMS) plus owner-entered days.
  const d = v.delivery as Record<string, unknown> | null | undefined;
  const s = v.shipping as Record<string, unknown> | null | undefined;
  if (d && typeof d === 'object' && d.active === true && s && typeof s === 'object') {
    const rate = d.feeMode === 'free' ? 0 : d.feeMode === 'fixed' ? int(d.priceIsk, 0, 100_000) : null;
    const h = [int(s.handlingMinDays, 0, 30), int(s.handlingMaxDays, 0, 30)] as const;
    const t = [int(s.transitMinDays, 0, 30), int(s.transitMaxDays, 0, 30)] as const;
    if (rate !== null && h[0] !== null && h[1] !== null && t[0] !== null && t[1] !== null && h[0] <= h[1] && t[0] <= t[1]) {
      out.shipping = { country, rateIsk: rate, handlingDays: [h[0], h[1]], transitDays: [t[0], t[1]] };
    }
  }
  return out.returns || out.shipping ? out : null;
}

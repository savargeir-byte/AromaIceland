/**
 * Old-catalog products that must NEVER be published or approved from the
 * Studio's bulk tools: tier R (prescription medicines) and tier U (legally
 * uncertain: alkyl-nitrite inhalants, numbing sprays, inhaling accessories).
 * They were imported as private drafts (see scripts/sanity/import-old-catalog-drafts.ts)
 * and wait for a lawyer's and the owner's decision.
 *
 * Source of truth: `excludedProducts` in scripts/migration/aroma/catalog-review.ts.
 * The slugs are copied here because the Studio bundle must not pull in the
 * migration scripts (they carry the whole old catalog). A unit test
 * (tests/unit/studio-bulk.test.ts) fails if the two lists ever differ.
 */

export const LEGAL_EXCLUSION_REASON = 'Bíður lagalegrar staðfestingar';

/** Same normalisation as the draft import script: decode, ð → d, strip accents, lower case. */
export const normalizeSlug = (s: string): string => {
  let decoded = s;
  try {
    decoded = decodeURIComponent(s);
  } catch {
    decoded = s;
  }
  return decoded
    .replace(/ð/g, 'd')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
};

/** Tier R – prescription medicines (PDE5 inhibitors). */
const TIER_R_SLUGS: readonly string[] = [
  'cenforce-200-pack-of-10',
  'cenforce-200-1-pc-tablet',
  'vidalista-60-pack-of-10',
  'vidalista-60-1pc-tablet',
  'super-kamagra-jelly',
  'kamagra-100mg-pack-of-4',
  'kamagra-jelly-100mg-5mg-sachet',
  'kamagra-jelly-one-week-pack',
  'viagra-200-mg-tablet',
  'lovegra-100-for-woman',
  'cobra-120',
  'cobra-120-pack-of-5',
  'sildalist-120-pack-of-6',
  'sildalist-120-1-pc-tablet',
];

/** Tier U – alkyl-nitrite inhalants, numbing / delay sprays and inhaling accessories. */
const TIER_U_SLUGS: readonly string[] = [
  // alkyl-nitrite inhalants
  'iron-fist-starlight-small',
  'super-rush-blacklabel',
  'fist-2',
  'rush-brut-premium',
  'iron-first',
  'mini-iron-fist',
  'everest-brutal',
  'deja-vu',
  'everest-hard-fist',
  'xtra-hard-no-limit-30ml',
  'gold-rush',
  'amyl-vintage-extra-strong',
  'super-rush-1',
  'hypo-power',
  'banana-amyl',
  'climax-by-evrest',
  'everest-hard-fist-lítil',
  'liquid-amyl',
  'liquid-colors-titanium',
  'amsterdam-new-formula',
  'amyl-poppers-1',
  'no-2-amyl-30ml',
  'iron-fist-starlight',
  'amyl-pocket',
  'amsterdam-xxx',
  'iron-fist-black-label',
  'the-unbreakable-ultra-strong-amyl',
  'amyl-titanium-lítil',
  'daddy',
  'amyl-double-black',
  'super-rush-xl-1',
  'rush-radikal',
  'amsterdam-black-label',
  'fuck-fist-10ml-hetta',
  'no-2-butanol-30ml',
  'super-rush-xl-black-label',
  'super-rush',
  'mini-iron-fist-ultra-strong',
  'iron-fist-ultra-strong',
  'amyl-titanium',
  'rush-zero',
  'everest-ultra-strong-xl',
  'canna-juice-1',
  'iron-fist',
  'juic-d-platinum',
  'rush-imperial-gold',
  'pig-black',
  'amsterdam-ultra-strong',
  // numbing / delay sprays
  'stay-hard-delay-spray',
  'deep-throat-spray-50ml',
  // inhaling accessories
  'no-flip-holder-24ml-square-bottles',
  'no-flip-holder-15ml-round-bottle',
  'poppers-sniffer-cap-small',
  'poppers-sniffer-cap-large',
  'poppers-mask',
  'poppers-mask-inhaler',
  'poppers-power-sniffer',
  'box-for-poppers-bottles-to-travel',
];

export const LEGAL_EXCLUDED_SLUGS: readonly string[] = [...TIER_R_SLUGS, ...TIER_U_SLUGS];

const EXCLUDED = new Set(LEGAL_EXCLUDED_SLUGS.map(normalizeSlug));
const TIER_R = new Set(TIER_R_SLUGS.map(normalizeSlug));

/** Why the migration flagged the product (BLOCKERS V13). Flagged for review, not decided: the owner decides. */
export const LEGAL_TIER_REASONS = {
  R: 'Lyfseðilsskylt lyf (PDE5-hemill); sala í vefverslun háð lyfjalögum',
  U: 'Lagaleg staða óljós (poppers, deyfisprey eða aukahlutir fyrir innöndun)',
} as const;

/**
 * True when a product is on the legal-exclusion list. Matched by slug AND by
 * document id (`product-<slug>`, the id the import used) so renaming the slug
 * in the Studio does not make a product eligible by accident.
 */
export function isLegallyExcluded(product: { id?: string; slug?: string }): boolean {
  if (product.slug && EXCLUDED.has(normalizeSlug(product.slug))) return true;
  const id = product.id?.replace(/^drafts\./, '');
  if (id?.startsWith('product-') && EXCLUDED.has(normalizeSlug(id.slice('product-'.length)))) return true;
  return false;
}

/** 'R' or 'U' for a product on the legal-exclusion list, otherwise undefined. */
export function legalExclusionTier(product: { id?: string; slug?: string }): 'R' | 'U' | undefined {
  if (!isLegallyExcluded(product)) return undefined;
  const id = product.id?.replace(/^drafts\./, '');
  const keys = [product.slug, id?.startsWith('product-') ? id.slice('product-'.length) : undefined];
  return keys.some((k) => k && TIER_R.has(normalizeSlug(k))) ? 'R' : 'U';
}

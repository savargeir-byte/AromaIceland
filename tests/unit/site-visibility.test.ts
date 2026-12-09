import { describe, expect, it } from 'vitest';
import { LEGAL_EXCLUDED_SLUGS, legalExclusionTier } from '@/sanity/lib/legal-exclusions';
import { siteVisibility } from '@/sanity/lib/site-visibility';

const cats = [
  { id: 'category-sleipiefni', title: 'Sleipiefni', publication: 'published' as const, hidden: false, archived: false },
  { id: 'category-poppers', title: 'Poppers', publication: 'draft' as const, hidden: false, archived: false },
];
const base = {
  id: 'product-x',
  slug: 'x',
  archived: false,
  hidden: false,
  publication: 'published' as const,
  approval: 'approved' as const,
  needsReview: false,
  categoryIds: ['category-sleipiefni'],
};

describe('siteVisibility (Studio "why not on the website")', () => {
  it('shows an approved, signed, published product', () => {
    expect(siteVisibility(base, cats)).toMatchObject({ kind: 'shown', shown: true, categoryNotes: [] });
  });

  it('names a documented restriction with its tier, never as a technical fault', () => {
    const v = siteVisibility({ ...base, id: 'drafts.product-gold-rush', slug: 'gold-rush', publication: 'draft', approval: 'pending', categoryIds: ['category-poppers'] }, cats);
    expect(v.kind).toBe('restriction');
    expect(v.reason).toContain('BLOCKERS V13, flokkur U');
    expect(v.reason).toContain('ekki tæknileg villa');
    expect(v.categoryNotes).toEqual(['Flokkur ekki á vefnum: Poppers']);
    expect(siteVisibility({ ...base, slug: 'cobra-120' }, cats).reason).toContain('flokkur R');
  });

  it('tells editorial states apart', () => {
    expect(siteVisibility({ ...base, publication: 'draft', approval: 'pending' }, cats).kind).toBe('draft');
    expect(siteVisibility({ ...base, approval: 'pending' }, cats).kind).toBe('unapproved');
    expect(siteVisibility({ ...base, needsReview: true }, cats).kind).toBe('unsigned');
    expect(siteVisibility({ ...base, hidden: true }, cats).kind).toBe('hidden');
    expect(siteVisibility({ ...base, archived: true }, cats).kind).toBe('archived');
    expect(siteVisibility({ ...base, publication: 'changed', needsReview: true }, cats)).toMatchObject({ kind: 'changed', shown: true });
  });

  it('reports a reference to a missing category as a technical fault', () => {
    const v = siteVisibility({ ...base, categoryIds: ['category-sleipiefni', 'category-gone'] }, cats);
    expect(v.kind).toBe('shown');
    expect(v.categoryNotes[0]).toMatch(/^Tæknileg villa: .*category-gone/);
  });

  it('gives every legally excluded product a tier (14 R, 58 U)', () => {
    const tiers = LEGAL_EXCLUDED_SLUGS.map((slug) => legalExclusionTier({ slug }));
    expect(tiers.filter((t) => t === 'R')).toHaveLength(14);
    expect(tiers.filter((t) => t === 'U')).toHaveLength(58);
    expect(legalExclusionTier({ slug: 'pjur-backdoor-1' })).toBeUndefined();
  });
});

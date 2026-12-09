/**
 * Acceptance check for the source → Sanity → website catalog reconciliation
 * (reports/catalog-reconciliation.json, written by scripts/sanity/catalog-reconcile.ts
 * against the live dataset). Offline: it checks the committed report against the
 * repository catalog and the legal-exclusion list, so a stale or incomplete report fails.
 */
import { describe, expect, it } from 'vitest';
import report from '../../reports/catalog-reconciliation.json';
import register from '../../content-import/inventory/source-register.json';
import wix from '../../content-import/inventory/wix-collections.json';
import { approvedProducts } from '@/data/catalog/approved';
import { LEGAL_EXCLUDED_SLUGS, normalizeSlug } from '@/sanity/lib/legal-exclusions';

const sorted = (xs: string[]) => [...xs].map(normalizeSlug).sort();

describe('catalog reconciliation (P0)', () => {
  it('accounts for all 112 source products and 13 collections', () => {
    expect(report.summary.sourceProducts).toBe(112);
    expect(register.products).toHaveLength(112);
    expect(report.records).toHaveLength(112);
    expect(report.summary.sourceCollections).toBe(13);
    expect(report.categories.map((c) => c.sanityId).sort()).toEqual(wix.collections.map((c) => c.sanity).sort());
  });

  it('has no technical gaps: nothing missing from Sanity, no lost category memberships, no category state missing', () => {
    expect(report.summary.technical).toBe(0);
    expect(report.summary.recordsMissingFromSanity).toEqual([]);
    expect(report.summary.documentsMissingCategories).toBe(0);
    expect(report.summary.siteCategoryGaps).toEqual([]);
    expect(report.summary.countMismatches).toEqual([]);
    expect(report.categories.filter((c) => c.state === 'MISSING')).toEqual([]);
    for (const c of report.categories) expect(c.sanityProductsAfterRepair, c.collection).toBeGreaterThanOrEqual(c.sourceProducts);
  });

  it('shows exactly the lawful records and restricts exactly the documented ones', () => {
    const shown = report.records.filter((r) => r.visibility.shown);
    const restricted = report.records.filter((r) => r.visibility.kind === 'restriction');
    expect(shown.length + restricted.length).toBe(112);
    expect(sorted(shown.map((r) => r.slug))).toEqual(sorted(approvedProducts.map((p) => p.slug)));
    expect(shown.every((r) => r.tier === 'A')).toBe(true);
    expect(sorted(restricted.map((r) => r.slug))).toEqual(sorted([...LEGAL_EXCLUDED_SLUGS]));
    expect(restricted.every((r) => r.tier !== 'A' && r.sanity.every((d) => d.state === 'draft' && d.approval !== 'approved'))).toBe(true);
  });

  it('keeps only categories without lawful products unpublished', () => {
    for (const c of report.categories.filter((x) => x.state !== 'published')) {
      const lawful = report.records.filter((r) => r.tier === 'A' && r.sourceCollections.includes(c.collection));
      expect(lawful.map((r) => r.slug), c.collection).toEqual([]);
    }
  });
});

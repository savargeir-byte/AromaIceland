import { describe, expect, it } from 'vitest';
import { isUnpublishedId, tagsForWebhook, TAGGED_TYPES } from '@/lib/revalidate';

describe('webhook revalidation tags', () => {
  it('refreshes only the changed type for known content types', () => {
    expect(tagsForWebhook('homePage')).toEqual(['homePage']);
    expect(tagsForWebhook('product')).toEqual(['product']);
    for (const t of TAGGED_TYPES) expect(tagsForWebhook(t)).toEqual([t]);
  });
  it('refreshes everything for types projected into many queries (image assets)', () => {
    expect(tagsForWebhook('sanity.imageAsset')).toEqual(['sanity']);
  });
  it('ignores drafts and release versions', () => {
    expect(isUnpublishedId('drafts.homePage')).toBe(true);
    expect(isUnpublishedId('versions.r1.homePage')).toBe(true);
    expect(isUnpublishedId('homePage')).toBe(false);
    expect(isUnpublishedId(undefined)).toBe(false);
  });
});

describe('cache tags stay in sync with the Sanity provider', () => {
  it('every type a Sanity fetch is tagged with is revalidated by the webhook', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync('src/lib/content/sanity-provider.ts', 'utf8');
    const used = new Set<string>();
    for (const m of src.matchAll(/\{ locale[^}]*\}, \[([^\]]+)\]\)/g)) {
      for (const t of m[1]!.matchAll(/'([A-Za-z.]+)'/g)) used.add(t[1]!);
    }
    expect(used.size).toBeGreaterThan(5);
    for (const t of used) expect(TAGGED_TYPES.has(t), t).toBe(true);
  });
});

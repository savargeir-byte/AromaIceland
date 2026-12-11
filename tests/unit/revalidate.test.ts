import { describe, expect, it } from 'vitest';
import { DERIVED_WEBHOOK_KEY_LABEL, isUnpublishedId, normalizeSecret, tagsForWebhook, TAGGED_TYPES, webhookSecrets } from '@/lib/revalidate';

describe('webhook revalidation tags', () => {
  it('refreshes only the changed type for known content types', () => {
    expect(tagsForWebhook('homePage')).toEqual(['homePage']);
    expect(tagsForWebhook('product')).toEqual(['product', 'productLinks', 'productPage']);
    for (const t of TAGGED_TYPES) if (t !== 'product') expect(tagsForWebhook(t)).toEqual([t]);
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

describe('webhook secrets', () => {
  const derive = (s: string, label: string) => `derived(${s.length},${label})`;
  const approval = 'a'.repeat(40);

  it('accepts the revalidate secret first, then the key derived from the approval secret', () => {
    expect(webhookSecrets({ SANITY_REVALIDATE_SECRET: 'rev', APPROVAL_SIGNING_SECRET: approval }, derive)).toEqual([
      'rev',
      `derived(40,${DERIVED_WEBHOOK_KEY_LABEL})`,
    ]);
  });

  it('never derives from a short or missing approval secret', () => {
    expect(webhookSecrets({ SANITY_REVALIDATE_SECRET: '', APPROVAL_SIGNING_SECRET: 'short' }, derive)).toEqual([]);
    expect(webhookSecrets({ SANITY_REVALIDATE_SECRET: 'rev', APPROVAL_SIGNING_SECRET: '' }, derive)).toEqual(['rev']);
  });

  it('normalizes pasted whitespace and quotes', () => {
    expect(normalizeSecret('  "abc" \n')).toBe('abc');
    expect(normalizeSecret("'abc'")).toBe('abc');
    expect(normalizeSecret('a"b')).toBe('a"b');
  });
});

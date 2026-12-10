import { describe, expect, it } from 'vitest';
import { META_DESCRIPTION_MAX, metaDescription } from '@/lib/seo';

describe('metaDescription (M10.5 fallbacks)', () => {
  it('uses the first non-empty candidate and collapses whitespace', () => {
    expect(metaDescription(undefined, '   ', '  Hello\n  world ', 'later')).toBe('Hello world');
  });

  it('returns undefined when there is nothing to use, and never invents text', () => {
    expect(metaDescription()).toBeUndefined();
    expect(metaDescription('', undefined, '  ')).toBeUndefined();
  });

  it('cuts long text at a word boundary within 160 characters with an ellipsis', () => {
    const long = Array.from({ length: 60 }, (_, i) => `word${i}`).join(' ');
    const out = metaDescription(long)!;
    expect(out.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    expect(out.endsWith('…')).toBe(true);
    expect(long.startsWith(out.slice(0, -1))).toBe(true);
    expect(out.slice(0, -1).endsWith(' ')).toBe(false);
  });

  it('keeps text of exactly 160 characters untouched', () => {
    const t = 'a'.repeat(META_DESCRIPTION_MAX);
    expect(metaDescription(t)).toBe(t);
  });
});

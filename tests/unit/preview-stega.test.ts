import { describe, expect, it } from 'vitest';
import { stegaAllowed } from '@/sanity/client';

describe('draft preview click-to-edit (stega) only touches text', () => {
  it('encodes human-readable text fields', () => {
    expect(stegaAllowed(['hero', 'scenes', 0, 'headline'])).toBe(true);
    expect(stegaAllowed(['sections', 2, 'tiles', 1, 'title'])).toBe(true);
    expect(stegaAllowed(['products', 4, 'shortDescription'])).toBe(true);
  });

  it('never encodes presets, types, slugs, routes or numbers', () => {
    for (const path of [
      ['sections', 0, 'type'],
      ['sections', 0, 'layout'],
      ['hero', 'scenes', 0, 'lighting'],
      ['hero', 'scenes', 0, 'layers', 0, 'slot'],
      ['products', 0, 'slug'],
      ['sections', 0, 'cta', 'href', 'pathname'],
      ['products', 0, 'price'],
      ['hero', 'motion', 'preset'],
    ]) {
      expect(stegaAllowed(path)).toBe(false);
    }
  });
});

import { describe, expect, it } from 'vitest';
import {
  ANIMATION_INTENSITIES,
  DEFAULT_HERO_VISUAL,
  DEFAULT_SECTION_VISUAL,
  HERO_BACKGROUNDS,
  HERO_VISUAL_PRESETS,
  SECTION_BACKGROUNDS,
  SECTION_VISUAL_PRESETS,
  intensityFactor,
  normalizeHeroBackground,
  normalizeHeroPreset,
  normalizeHeroVisual,
  normalizeIntensity,
  normalizeSectionBackground,
  normalizeSectionPreset,
  normalizeSectionVisual,
  resolveSectionBackground,
} from '@/lib/content/presets';
import { HOME_PAGE_QUERY, mapHero, mapHomeSection } from '@/lib/content/sanity-provider';
import { phoneColumns, phoneFullRow } from '@/lib/bento-layout';
import { hero as heroSchema, homeSection as homeSectionSchema } from '@/sanity/schemaTypes/objects/home';

describe('home visual normalizers', () => {
  it('keeps every listed value', () => {
    for (const { value } of SECTION_VISUAL_PRESETS) expect(normalizeSectionPreset(value)).toBe(value);
    for (const { value } of HERO_VISUAL_PRESETS) expect(normalizeHeroPreset(value)).toBe(value);
    for (const { value } of ANIMATION_INTENSITIES) expect(normalizeIntensity(value)).toBe(value);
    for (const { value } of SECTION_BACKGROUNDS) expect(normalizeSectionBackground(value)).toBe(value);
    for (const { value } of HERO_BACKGROUNDS) expect(normalizeHeroBackground(value)).toBe(value);
  });

  it('falls back to the pre-existing look for unknown, missing or malformed values', () => {
    for (const bad of [undefined, null, '', 'neon', 42, {}, ['deck'], 'DECK']) {
      expect(normalizeSectionPreset(bad)).toBe('signature');
      expect(normalizeHeroPreset(bad)).toBe('deck');
      expect(normalizeIntensity(bad)).toBe('standard');
      expect(normalizeSectionBackground(bad)).toBe('auto');
      expect(normalizeHeroBackground(bad)).toBe('auto');
    }
  });

  it('does not accept a section-only value on the hero (and vice versa)', () => {
    expect(normalizeHeroBackground('photo')).toBe('auto');
    expect(normalizeHeroBackground('grain')).toBe('auto');
    expect(normalizeHeroPreset('editorial')).toBe('deck');
    expect(normalizeSectionPreset('deck')).toBe('signature');
  });

  it('builds complete visuals from stored field names or from an already-mapped object', () => {
    expect(normalizeSectionVisual(undefined)).toEqual(DEFAULT_SECTION_VISUAL);
    expect(normalizeHeroVisual(null)).toEqual(DEFAULT_HERO_VISUAL);
    expect(normalizeSectionVisual({ visualPreset: 'editorial', animationIntensity: 'expressive', backgroundTreatment: 'photo' })).toEqual({
      preset: 'editorial',
      intensity: 'expressive',
      background: 'photo',
    });
    expect(normalizeHeroVisual({ preset: 'immersive', intensity: 'off', background: 'shafts' })).toEqual({
      preset: 'immersive',
      intensity: 'off',
      background: 'shafts',
    });
    expect(normalizeHeroVisual({ visualPreset: 'minimal', animationIntensity: 'loud' })).toEqual({ ...DEFAULT_HERO_VISUAL, preset: 'minimal' });
  });

  it('maps intensity to a motion multiplier, off = still', () => {
    expect(intensityFactor('off')).toBe(0);
    expect(intensityFactor('subtle')).toBeLessThan(intensityFactor('standard'));
    expect(intensityFactor('expressive')).toBeGreaterThan(intensityFactor('standard'));
  });

  it('resolves auto per section type and needs an image for photo', () => {
    expect(resolveSectionBackground('contact', 'auto', false)).toBe('aurora');
    expect(resolveSectionBackground('faq', 'auto', false)).toBe('none');
    expect(resolveSectionBackground('faq', 'photo', true)).toBe('photo');
    expect(resolveSectionBackground('faq', 'photo', false)).toBe('none');
    expect(resolveSectionBackground('customerService', 'photo', false)).toBe('steel');
    // The image band already IS its photograph.
    expect(resolveSectionBackground('imageBand', 'photo', true)).toBe('shafts');
    expect(resolveSectionBackground('about', 'grain', false)).toBe('grain');
  });

  it('labels every option in Icelandic for the Studio', () => {
    for (const list of [SECTION_VISUAL_PRESETS, HERO_VISUAL_PRESETS, ANIMATION_INTENSITIES, SECTION_BACKGROUNDS, HERO_BACKGROUNDS]) {
      for (const o of list) expect(o.title.length).toBeGreaterThan(2);
    }
  });
});

describe('home visual mapping (Sanity provider)', () => {
  const scene = { _key: 's1', headline: 'Velkomin', description: 'Texti' };

  it('queries the new fields on the hero and on sections', () => {
    expect(HOME_PAGE_QUERY.match(/visualPreset/g)).toHaveLength(2);
    // hero, sections and bento tiles (each tile sets its own float intensity)
    expect(HOME_PAGE_QUERY.match(/animationIntensity/g)).toHaveLength(3);
    expect(HOME_PAGE_QUERY.match(/backgroundTreatment/g)).toHaveLength(2);
  });

  it('maps hero visuals and defaults documents published before the fields existed', () => {
    expect(mapHero({ scenes: [scene] })?.visual).toEqual(DEFAULT_HERO_VISUAL);
    expect(mapHero({ scenes: [scene], visualPreset: 'immersive', animationIntensity: 'subtle', backgroundTreatment: 'shafts' })?.visual).toEqual({
      preset: 'immersive',
      intensity: 'subtle',
      background: 'shafts',
    });
    expect(mapHero({ scenes: [scene], visualPreset: 'injected<script>', animationIntensity: null, backgroundTreatment: 'photo' })?.visual).toEqual(
      DEFAULT_HERO_VISUAL,
    );
  });

  it('maps section visuals without touching order, visibility or text', () => {
    const raw = {
      _key: 'k1',
      type: 'faq',
      visible: false,
      eyebrow: 'Spurt og svarað',
      title: 'Algengar spurningar',
      visualPreset: 'editorial',
      animationIntensity: 'off',
      backgroundTreatment: 'grain',
    };
    const s = mapHomeSection(raw);
    expect(s).toMatchObject({ key: 'k1', type: 'faq', visible: false, eyebrow: 'Spurt og svarað', title: 'Algengar spurningar' });
    expect(s?.visual).toEqual({ preset: 'editorial', intensity: 'off', background: 'grain' });
    expect(mapHomeSection({ _key: 'k2', type: 'about', title: 'Um okkur' })?.visual).toEqual(DEFAULT_SECTION_VISUAL);
    expect(mapHomeSection({ _key: 'k3', type: 'about', title: 'Um okkur', visualPreset: 'gold', backgroundTreatment: 7 as unknown as string })?.visual).toEqual(
      DEFAULT_SECTION_VISUAL,
    );
  });
});

describe('home visual schema fields', () => {
  type Field = { name: string; title?: string; description?: string; initialValue?: unknown; options?: { list?: { value: string }[] } };
  const fields = (t: unknown) => (t as { fields: Field[] }).fields;

  it.each([
    ['hero', heroSchema, 'deck'],
    ['homeSection', homeSectionSchema, 'signature'],
  ] as const)('%s has Icelandic look fields with safe initial values', (_name, schema, preset) => {
    const byName = new Map(fields(schema).map((f) => [f.name, f]));
    expect(byName.get('visualPreset')?.initialValue).toBe(preset);
    expect(byName.get('animationIntensity')?.initialValue).toBe('standard');
    expect(byName.get('backgroundTreatment')?.initialValue).toBe('auto');
    for (const n of ['visualPreset', 'animationIntensity', 'backgroundTreatment']) {
      const f = byName.get(n)!;
      expect(f.title).toMatch(/[A-ZÁÐÉÍÓÚÝÞÆÖ]/);
      expect(f.description?.length).toBeGreaterThan(20);
      expect(f.options?.list?.map((o) => o.value)).toContain(f.initialValue);
    }
  });
});

describe('bento phone composition', () => {
  it('gives a half-width tile the full row only when it would sit alone', () => {
    const t = (size: 'feature' | 'wide' | 'tall' | 'square') => ({ size });
    // feature, 3 halves (last one alone), wide, 1 half (alone), 2 halves (paired)
    expect(phoneFullRow([t('feature'), t('square'), t('square'), t('square'), t('wide'), t('tall'), t('wide'), t('square'), t('square')])).toEqual([
      false, false, false, true, false, true, false, false, false,
    ]);
    expect(phoneFullRow([])).toEqual([]);
    expect(phoneColumns([t('feature'), t('square'), t('square'), t('square'), t('wide'), t('tall'), t('tall')])).toEqual([
      undefined, 0, 1, undefined, undefined, 0, 1,
    ]);
  });
});

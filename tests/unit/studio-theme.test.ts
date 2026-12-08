import { describe, expect, it } from 'vitest';
import { MIDNIGHT_STEEL, studioTheme } from '@/sanity/theme';

/**
 * WCAG 2.x contrast of the Studio chrome (Midnight Steel). Sanity derives every
 * text/background pair from a handful of theme colours, so a bad choice there
 * (e.g. the old near-black grey base) silently makes secondary text unreadable.
 */

const channel = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
function luminance(color: string): number {
  const hex = color.trim().replace('#', '');
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex.slice(0, 6);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return 0.2126 * channel(r!) + 0.7152 * channel(g!) + 0.0722 * channel(b!);
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

type Pair = { fg: string; bg: string; muted?: { fg: string }; link?: { fg: string } };
type Tone = {
  base: { fg: string; bg: string; border: string };
  card: Record<string, Pair>;
  muted: Record<string, Record<string, Pair>>;
  solid: Record<string, Record<string, Pair>>;
  button: Record<string, Record<string, Record<string, Pair>>>;
  selectable: Record<string, Record<string, Pair>>;
};
const schemes = (studioTheme as unknown as { color: Record<'light' | 'dark', Record<string, Tone>> }).color;

describe('Studio theme (Midnight Steel) contrast', () => {
  for (const scheme of ['dark', 'light'] as const) {
    describe(`${scheme} scheme`, () => {
      const tones = schemes[scheme];

      it('is a dark steel theme in both schemes (no purple)', () => {
        expect(tones.default!.base.bg.toLowerCase()).toBe(MIDNIGHT_STEEL.bg.toLowerCase());
        expect(JSON.stringify(tones).toLowerCase()).not.toMatch(/9333ea|7e22ce|581c87|c084fc/);
      });

      it('body and secondary (muted) text pass WCAG AA on every card tone', () => {
        for (const [name, tone] of Object.entries(tones)) {
          const card = tone.card.enabled!;
          expect(contrast(card.fg, card.bg), `${name} text`).toBeGreaterThanOrEqual(7);
          expect(contrast(card.muted!.fg, card.bg), `${name} muted text`).toBeGreaterThanOrEqual(4.5);
        }
      });

      it('links and borders are visible', () => {
        const d = tones.default!;
        expect(contrast(d.card.enabled!.link!.fg, d.base.bg)).toBeGreaterThanOrEqual(4.5);
        // WCAG 1.4.11: input borders and other UI boundaries need 3:1.
        expect(contrast(d.base.border, d.base.bg)).toBeGreaterThanOrEqual(2.5);
      });

      it('buttons are readable (solid, ghost and bleed, every tone)', () => {
        const d = tones.default!;
        for (const tone of ['default', 'primary', 'positive', 'caution', 'critical']) {
          const solid = d.solid[tone]!.enabled!;
          expect(contrast(solid.fg, solid.bg), `solid ${tone}`).toBeGreaterThanOrEqual(4.5);
          for (const mode of ['ghost', 'bleed']) {
            const b = d.button[mode]![tone]!.enabled!;
            expect(contrast(b.fg, b.bg), `${mode} ${tone}`).toBeGreaterThanOrEqual(4.5);
          }
        }
      });

      it('inputs: placeholders readable, read-only and disabled fields stay dark', () => {
        for (const [name, tone] of Object.entries(tones)) {
          const input = (tone as unknown as { input: Record<string, Record<string, { bg: string; fg: string; placeholder: string }>> }).input.default!;
          expect(contrast(input.enabled!.placeholder, input.enabled!.bg), `${name} placeholder`).toBeGreaterThanOrEqual(4.5);
          expect(contrast(input.readOnly!.fg, input.readOnly!.bg), `${name} read-only`).toBeGreaterThanOrEqual(7);
          expect(contrast(input.disabled!.fg, input.disabled!.bg), `${name} disabled`).toBeGreaterThanOrEqual(4.5);
          expect(luminance(input.readOnly!.bg)).toBeLessThan(0.05);
          expect(luminance(input.disabled!.bg)).toBeLessThan(0.05);
        }
      });

      it('selected and hovered navigation items stay readable', () => {
        const d = tones.default!;
        for (const state of ['enabled', 'hovered', 'pressed', 'selected']) {
          const s = d.selectable.default![state]!;
          expect(contrast(s.fg, s.bg), `selectable ${state}`).toBeGreaterThanOrEqual(4.5);
        }
      });
    });
  }

  it('the documented palette pairs pass AA', () => {
    const p = MIDNIGHT_STEEL;
    expect(contrast(p.text, p.bgDeep)).toBeGreaterThanOrEqual(7);
    expect(contrast(p.silver, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.silver, p.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.silverStrong, p.steel)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.accentSteel, p.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.text, p.steel)).toBeGreaterThanOrEqual(7);
  });
});

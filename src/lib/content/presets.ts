import type {
  AnimationIntensity,
  BackgroundTreatment,
  HeroBackground,
  HeroVisual,
  HeroVisualPreset,
  HomeSectionType,
  LightingPreset,
  OverlayStrength,
  ProductFrame,
  ProductPosition,
  ProductScale,
  SectionVisual,
  TextPlacement,
  TileAspect,
  VisualPreset,
} from './types';

export const LIGHTING_PRESETS: readonly LightingPreset[] = ['steel', 'midnight', 'graphite', 'cobalt'];
export const OVERLAY_STRENGTHS: readonly OverlayStrength[] = ['soft', 'medium', 'strong'];
export const TEXT_PLACEMENTS: readonly TextPlacement[] = ['bottom-left', 'bottom-center', 'top-left', 'center'];
export const TILE_ASPECTS: readonly TileAspect[] = ['auto', 'landscape', 'portrait', 'square'];

/** V2 (purple) lighting values that may still exist in stored content. */
const LEGACY_LIGHTING: Record<string, LightingPreset> = {
  amethyst: 'steel',
  nebula: 'cobalt',
  dusk: 'graphite',
};

/** Maps any stored value (including V2 names) to a Midnight Steel preset. */
export function normalizeLighting(value: unknown, fallback: LightingPreset = 'steel'): LightingPreset {
  if (typeof value !== 'string') return fallback;
  if ((LIGHTING_PRESETS as readonly string[]).includes(value)) return value as LightingPreset;
  return LEGACY_LIGHTING[value] ?? fallback;
}

function pick<T extends string>(list: readonly T[], value: unknown, fallback: T): T {
  return typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : fallback;
}

export const normalizeOverlay = (v: unknown): OverlayStrength => pick(OVERLAY_STRENGTHS, v, 'medium');
export const normalizeTextPlacement = (v: unknown): TextPlacement => pick(TEXT_PLACEMENTS, v, 'bottom-left');
export const normalizeAspect = (v: unknown): TileAspect => pick(TILE_ASPECTS, v, 'auto');

/* -------------------------------------------------------------------------- */
/* Home visuals (hero + home sections): preset, animation intensity, background */
/* -------------------------------------------------------------------------- */

/**
 * Every option list carries its Icelandic Studio label, so the schema
 * (src/sanity/schemaTypes/objects/home.ts) and the website share ONE closed
 * list. Unknown or missing stored values always fall back to the first entry,
 * which is the look the site had before these fields existed.
 */
type Option<T extends string> = { value: T; title: string };

export const SECTION_VISUAL_PRESETS = [
  { value: 'signature', title: 'Einkenni – sjálfgefið útlit hlutans' },
  { value: 'editorial', title: 'Ritstjórn – ósamhverft, mikið loft, stórt letur' },
  { value: 'immersive', title: 'Umlykjandi – sterkari lýsing og mynd yfir alla breidd' },
  { value: 'minimal', title: 'Látlaust – kyrrt og hreint, engin skrautlög' },
] as const satisfies readonly Option<VisualPreset>[];

export const HERO_VISUAL_PRESETS = [
  { value: 'deck', title: 'Myndastokkur – mynd í fljótandi, upplýstum ramma (sjálfgefið)' },
  { value: 'immersive', title: 'Umlykjandi – myndin fyllir allan skjáinn' },
  { value: 'minimal', title: 'Látlaust – kyrr mynd, engin ljósaáhrif' },
] as const satisfies readonly Option<HeroVisualPreset>[];

export const ANIMATION_INTENSITIES = [
  { value: 'standard', title: 'Venjuleg (sjálfgefið)' },
  { value: 'subtle', title: 'Lítil' },
  { value: 'expressive', title: 'Mikil' },
  { value: 'off', title: 'Engin hreyfing' },
] as const satisfies readonly Option<AnimationIntensity>[];

export const SECTION_BACKGROUNDS = [
  { value: 'auto', title: 'Sjálfvirkt – eftir tegund hlutans (sjálfgefið)' },
  { value: 'steel', title: 'Stálblátt ljós' },
  { value: 'aurora', title: 'Norðurljós' },
  { value: 'shafts', title: 'Ljósgeislar' },
  { value: 'grain', title: 'Filmukorn á dökkum grunni' },
  { value: 'photo', title: 'Mynd hlutans (dempuð í bakgrunni)' },
  { value: 'none', title: 'Enginn – hreinn dökkur grunnur' },
] as const satisfies readonly Option<BackgroundTreatment>[];

export const HERO_BACKGROUNDS = [
  { value: 'auto', title: 'Sjálfvirkt – norðurljós, mistur og ljósgeislar (sjálfgefið)' },
  { value: 'aurora', title: 'Norðurljós og mistur' },
  { value: 'shafts', title: 'Ljósgeislar' },
  { value: 'steel', title: 'Stálblátt ljós, kyrrt' },
  { value: 'none', title: 'Engin ljósaáhrif' },
] as const satisfies readonly Option<HeroBackground>[];

export const PRODUCT_POSITIONS = [
  { value: 'right', title: 'Hægra megin (sjálfgefið)' },
  { value: 'left', title: 'Vinstra megin' },
  { value: 'center', title: 'Fyrir miðju' },
] as const satisfies readonly Option<ProductPosition>[];

export const PRODUCT_MOBILE_POSITIONS = [...PRODUCT_POSITIONS, { value: 'hidden', title: 'Fela í síma' }] as const satisfies readonly Option<ProductPosition | 'hidden'>[];

export const PRODUCT_SCALES = [
  { value: 'md', title: 'Miðlungs (sjálfgefið)' },
  { value: 'sm', title: 'Lítil' },
  { value: 'lg', title: 'Stór' },
] as const satisfies readonly Option<ProductScale>[];

export const PRODUCT_FRAMES = [
  { value: 'plate', title: 'Upplýst mynd á steinstalli – fyrir vörumyndir með bakgrunni (sjálfgefið)' },
  { value: 'cutout', title: 'Frístandandi – aðeins fyrir PNG/WebP með gegnsæjum bakgrunni' },
] as const satisfies readonly Option<ProductFrame>[];

const values = <T extends string>(list: readonly Option<T>[]): readonly T[] => list.map((o) => o.value);

export const normalizeProductPosition = (v: unknown): ProductPosition => pick(values(PRODUCT_POSITIONS), v, 'right');
export const normalizeProductMobilePosition = (v: unknown): ProductPosition | 'hidden' => pick(values(PRODUCT_MOBILE_POSITIONS), v, 'right');
export const normalizeProductScale = (v: unknown): ProductScale => pick(values(PRODUCT_SCALES), v, 'md');
export const normalizeProductFrame = (v: unknown): ProductFrame => pick(values(PRODUCT_FRAMES), v, 'plate');

export const normalizeSectionPreset = (v: unknown): VisualPreset => pick(values(SECTION_VISUAL_PRESETS), v, 'signature');
export const normalizeHeroPreset = (v: unknown): HeroVisualPreset => pick(values(HERO_VISUAL_PRESETS), v, 'deck');
export const normalizeIntensity = (v: unknown): AnimationIntensity => pick(values(ANIMATION_INTENSITIES), v, 'standard');
export const normalizeSectionBackground = (v: unknown): BackgroundTreatment => pick(values(SECTION_BACKGROUNDS), v, 'auto');
export const normalizeHeroBackground = (v: unknown): HeroBackground => pick(values(HERO_BACKGROUNDS), v, 'auto');

export const DEFAULT_SECTION_VISUAL: SectionVisual = { preset: 'signature', intensity: 'standard', background: 'auto' };
export const DEFAULT_HERO_VISUAL: HeroVisual = { preset: 'deck', intensity: 'standard', background: 'auto' };

type RawVisual = { visualPreset?: unknown; animationIntensity?: unknown; backgroundTreatment?: unknown } | null | undefined;

/** Stored section fields (any shape) → a complete, valid SectionVisual. */
export function normalizeSectionVisual(raw: RawVisual | Partial<SectionVisual>): SectionVisual {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    preset: normalizeSectionPreset(r.visualPreset ?? r.preset),
    intensity: normalizeIntensity(r.animationIntensity ?? r.intensity),
    background: normalizeSectionBackground(r.backgroundTreatment ?? r.background),
  };
}

/** Stored hero fields (any shape) → a complete, valid HeroVisual. */
export function normalizeHeroVisual(raw: RawVisual | Partial<HeroVisual>): HeroVisual {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    preset: normalizeHeroPreset(r.visualPreset ?? r.preset),
    intensity: normalizeIntensity(r.animationIntensity ?? r.intensity),
    background: normalizeHeroBackground(r.backgroundTreatment ?? r.background),
  };
}

/** Motion multiplier written to `--motion-k` (0 = still). Reduced motion always wins in CSS. */
export function intensityFactor(i: AnimationIntensity): number {
  return { off: 0, subtle: 0.5, standard: 1, expressive: 1.6 }[i];
}

/** The background each section type gets for `auto` (the look before these fields existed). */
const AUTO_BACKGROUND: Partial<Record<HomeSectionType, Exclude<BackgroundTreatment, 'auto' | 'photo'>>> = {
  customerService: 'steel',
  newArrivals: 'steel',
  bento: 'steel',
  contact: 'aurora',
  imageBand: 'shafts',
};

/**
 * The treatment that is actually drawn. `auto` resolves per section type;
 * `photo` needs a section image and otherwise falls back like `auto`.
 * Image-led types (image band) already show their photograph, so `photo` is a no-op there.
 */
export function resolveSectionBackground(
  type: HomeSectionType,
  background: BackgroundTreatment,
  hasImage: boolean,
): Exclude<BackgroundTreatment, 'auto'> {
  if (background === 'photo') return hasImage && type !== 'imageBand' ? 'photo' : (AUTO_BACKGROUND[type] ?? 'none');
  if (background === 'auto') return AUTO_BACKGROUND[type] ?? 'none';
  return background;
}

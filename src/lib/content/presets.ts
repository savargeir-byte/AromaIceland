import type { LightingPreset, OverlayStrength, TextPlacement, TileAspect } from './types';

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

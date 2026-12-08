import { buildLegacyTheme } from 'sanity';

/**
 * Aroma Iceland Studio theme – MIDNIGHT STEEL (V3): premium, dark steel-blue.
 *
 *   #06080D / #0B1017 backgrounds · #131A22 cards · #1F3A5F steel · #10263F midnight
 *   #3B82F6 accent · #60A5FA accent steel · #AAB4C3 silver (secondary text) · #F3F7FB text
 *
 * How Sanity derives the colours (buildLegacyTheme): every grey in the UI is a
 * mix between the background, `--gray-base` and the text colour. Secondary
 * ("muted") text is 80 % `--gray-base`, borders are 40 %. The old purple theme
 * used a near-black grey base, which made secondary text almost invisible.
 * Here the grey base is a light silver so secondary text is ≈ #A9B4C3 – about
 * 8.5:1 on the background (WCAG AA needs 4.5:1) – and borders/dividers are
 * clearly visible (≈ 3:1, the WCAG minimum for input borders).
 *
 * Buttons: Sanity puts dark text on solid buttons, so the primary button colour
 * is the light accent steel (#60A5FA) – dark text on it is ≈ 7:1.
 *
 * Both colour schemes are dark on purpose: the owner works in the dark Studio
 * (see StudioClient) and the "light" option in the user menu must stay legible
 * rather than mixing light surfaces with these light greys.
 *
 * Contrast is unit tested in tests/unit/studio-theme.test.ts.
 */
export const MIDNIGHT_STEEL = {
  bg: '#0B1017',
  bgDeep: '#06080D',
  surface: '#0E141B',
  card: '#131A22',
  steel: '#1F3A5F',
  midnight: '#10263F',
  accent: '#3B82F6',
  accentSteel: '#60A5FA',
  silver: '#AAB4C3',
  /** Secondary text that passes AA on every Midnight Steel surface (incl. cards). */
  silverStrong: '#C3CCD8',
  text: '#F3F7FB',
  border: 'rgba(140,170,200,0.16)',
  borderStrong: 'rgba(140,170,200,0.30)',
} as const;

const legacyTheme = buildLegacyTheme({
  '--black': MIDNIGHT_STEEL.bgDeep,
  '--white': MIDNIGHT_STEEL.text,
  // Silver grey base → readable secondary text and visible borders (see above).
  '--gray-base': '#C4CFDE',
  '--gray': MIDNIGHT_STEEL.silver,
  '--component-bg': MIDNIGHT_STEEL.bg,
  '--component-text-color': MIDNIGHT_STEEL.text,
  '--brand-primary': MIDNIGHT_STEEL.accentSteel,
  '--default-button-color': '#B8C3D2',
  '--default-button-primary-color': MIDNIGHT_STEEL.accentSteel,
  '--default-button-success-color': '#4ADE80',
  '--default-button-warning-color': '#FBBF24',
  '--default-button-danger-color': '#F87171',
  '--state-info-color': MIDNIGHT_STEEL.accentSteel,
  '--state-success-color': '#4ADE80',
  '--state-warning-color': '#FBBF24',
  '--state-danger-color': '#F87171',
  '--main-navigation-color': MIDNIGHT_STEEL.bg,
  '--main-navigation-color--inverted': MIDNIGHT_STEEL.text,
  '--focus-color': MIDNIGHT_STEEL.accentSteel,
});

/**
 * The legacy builder takes disabled / read-only input colours from Sanity's
 * fixed LIGHT grey scale, which on a dark theme gives near-white boxes (and
 * near-white text on them for disabled fields). Placeholders come out at ≈ 2:1.
 * Replace those few values with Midnight Steel ones (unit tested for contrast).
 */
type InputState = { bg: string; bg2: string; fg: string; border: string; placeholder: string };
type MutableColors = Record<string, Record<string, { input: Record<string, Record<string, InputState>> }>>;
const INPUT_PLACEHOLDER = '#8E99A8';
for (const scheme of Object.values((legacyTheme as unknown as { color: MutableColors }).color)) {
  for (const tone of Object.values(scheme)) {
    const input = tone.input.default;
    if (!input) continue;
    for (const state of ['enabled', 'hovered'] as const) if (input[state]) input[state].placeholder = INPUT_PLACEHOLDER;
    input.readOnly = { bg: MIDNIGHT_STEEL.surface, bg2: MIDNIGHT_STEEL.surface, fg: MIDNIGHT_STEEL.silverStrong, border: '#2F3946', placeholder: INPUT_PLACEHOLDER };
    input.disabled = { bg: MIDNIGHT_STEEL.surface, bg2: MIDNIGHT_STEEL.surface, fg: '#8E99A8', border: '#28313C', placeholder: '#6B7685' };
  }
}

export const studioTheme = legacyTheme;

import { buildLegacyTheme } from 'sanity';

/**
 * Aroma Iceland Studio theme – MIDNIGHT AMETHYST (V3): premium, deep violet.
 *
 *   #07060d / #0C0915 backgrounds · #17121f cards · #3b1f5f steel · #22103f midnight
 *   #8b5cf6 accent · #a78bfa accent steel · #b5abc6 silver (secondary text) · #f6f3fb text
 *
 * How Sanity derives the colours (buildLegacyTheme): every grey in the UI is a
 * mix between the background, `--gray-base` and the text colour. Secondary
 * ("muted") text is 80 % `--gray-base`, borders are 40 %. The old purple theme
 * used a near-black grey base, which made secondary text almost invisible.
 * Here the grey base is a light silver so secondary text is ≈ #B5ABC6 – about
 * 8.5:1 on the background (WCAG AA needs 4.5:1) – and borders/dividers are
 * clearly visible (≈ 3:1, the WCAG minimum for input borders).
 *
 * Buttons: Sanity puts dark text on solid buttons, so the primary button colour
 * is the light accent steel (#a78bfa) – dark text on it is ≈ 7:1.
 *
 * Both colour schemes are dark on purpose: the owner works in the dark Studio
 * (see StudioClient) and the "light" option in the user menu must stay legible
 * rather than mixing light surfaces with these light greys.
 *
 * Contrast is unit tested in tests/unit/studio-theme.test.ts.
 */
export const MIDNIGHT_STEEL = {
  bg: '#0C0915',
  bgDeep: '#07060d',
  surface: '#110d1b',
  card: '#17121f',
  steel: '#3b1f5f',
  midnight: '#22103f',
  accent: '#8b5cf6',
  accentSteel: '#a78bfa',
  silver: '#b5abc6',
  /** Secondary text that passes AA on every Midnight Steel surface (incl. cards). */
  silverStrong: '#CEC5DD',
  text: '#f6f3fb',
  border: 'rgba(170,150,210,0.16)',
  borderStrong: 'rgba(170,150,210,0.30)',
} as const;

const legacyTheme = buildLegacyTheme({
  '--black': MIDNIGHT_STEEL.bgDeep,
  '--white': MIDNIGHT_STEEL.text,
  // Silver grey base → readable secondary text and visible borders (see above).
  '--gray-base': '#D3C9E6',
  '--gray': MIDNIGHT_STEEL.silver,
  '--component-bg': MIDNIGHT_STEEL.bg,
  '--component-text-color': MIDNIGHT_STEEL.text,
  '--brand-primary': MIDNIGHT_STEEL.accentSteel,
  '--default-button-color': '#C6BCDA',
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
const INPUT_PLACEHOLDER = '#9C92B0';
for (const scheme of Object.values((legacyTheme as unknown as { color: MutableColors }).color)) {
  for (const tone of Object.values(scheme)) {
    const input = tone.input.default;
    if (!input) continue;
    for (const state of ['enabled', 'hovered'] as const) if (input[state]) input[state].placeholder = INPUT_PLACEHOLDER;
    input.readOnly = { bg: MIDNIGHT_STEEL.surface, bg2: MIDNIGHT_STEEL.surface, fg: MIDNIGHT_STEEL.silverStrong, border: '#372D48', placeholder: INPUT_PLACEHOLDER };
    input.disabled = { bg: MIDNIGHT_STEEL.surface, bg2: MIDNIGHT_STEEL.surface, fg: '#9C92B0', border: '#2E263C', placeholder: '#776D8A' };
  }
}

export const studioTheme = legacyTheme;

import { buildLegacyTheme } from 'sanity';

/**
 * Aroma Iceland Studio theme – the website's deep purple palette.
 *   #08060F main background · #160B26 secondary · #581C87 deep purple
 *   #9333EA primary accent · #C084FC light accent · #F5F3FF text
 * Contrast: #F5F3FF on #08060F ≈ 18:1; white on #7E22CE buttons ≈ 7:1.
 * The Studio opens in dark mode (see StudioClient); light mode stays available
 * in the user menu and uses the same accent colours.
 */
export const studioTheme = buildLegacyTheme({
  '--black': '#08060F',
  '--white': '#F5F3FF',
  '--gray-base': '#160B26',
  '--gray': '#8B83A0',
  '--component-bg': '#0F0A1A',
  '--component-text-color': '#F5F3FF',
  '--brand-primary': '#9333EA',
  '--default-button-color': '#6B6380',
  '--default-button-primary-color': '#7E22CE',
  '--default-button-success-color': '#16A34A',
  '--default-button-warning-color': '#D97706',
  '--default-button-danger-color': '#DC2626',
  '--state-info-color': '#C084FC',
  '--state-success-color': '#22C55E',
  '--state-warning-color': '#F59E0B',
  '--state-danger-color': '#EF4444',
  '--main-navigation-color': '#08060F',
  '--main-navigation-color--inverted': '#F5F3FF',
  '--focus-color': '#C084FC',
});

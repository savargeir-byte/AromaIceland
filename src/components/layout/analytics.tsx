import Script from 'next/script';
import { isProduction, publicEnv } from '@/lib/env';

/**
 * Privacy-friendly analytics hook-up. DISABLED by default.
 * Renders nothing unless NEXT_PUBLIC_ANALYTICS_PROVIDER is set AND the site
 * runs in production. Enabling requires owner approval and a cookie/consent review
 * (Plausible is cookieless; update the cookies page and CSP when enabling).
 */
export function Analytics() {
  if (!isProduction) return null;
  if (publicEnv.NEXT_PUBLIC_ANALYTICS_PROVIDER === 'plausible' && publicEnv.NEXT_PUBLIC_PLAUSIBLE_DOMAIN) {
    return (
      <Script
        defer
        data-domain={publicEnv.NEXT_PUBLIC_PLAUSIBLE_DOMAIN}
        src="https://plausible.io/js/script.js"
        strategy="afterInteractive"
      />
    );
  }
  return null;
}

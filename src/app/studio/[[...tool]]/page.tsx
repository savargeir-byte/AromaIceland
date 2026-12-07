import type { Metadata, Viewport } from 'next';
import type { CSSProperties } from 'react';
import { isSanityConfigured } from '@/lib/env';
import { StudioLoader } from './StudioLoader';

/**
 * Embedded Sanity Studio at /studio.
 *
 * Without NEXT_PUBLIC_SANITY_PROJECT_ID a plain setup notice is rendered and the
 * Studio bundle is never imported (StudioClient is loaded dynamically below).
 */

const baseMetadata: Metadata = {
  title: 'Aroma Iceland Studio',
  robots: { index: false, follow: false, nocache: true },
};

/**
 * Equivalent of next-sanity's studio metadata, declared here so the setup notice
 * does not import `next-sanity/studio` (which pulls in the Studio's global font
 * CSS and would request fonts from Sanity's CDN even when no Studio is shown).
 */
export const metadata: Metadata = { ...baseMetadata, referrer: 'same-origin' };

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default function StudioPage() {
  if (!isSanityConfigured) return <SetupNotice />;
  return <StudioLoader />;
}

const code: CSSProperties = {
  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
  background: '#f1ede6',
  padding: '0.1em 0.35em',
  borderRadius: 4,
  fontSize: '0.92em',
};

function SetupNotice() {
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '2rem',
        background: '#faf8f4',
        color: '#2b2722',
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        lineHeight: 1.6,
      }}
    >
      <section
        aria-labelledby="studio-setup-title"
        style={{
          maxWidth: 640,
          width: '100%',
          background: '#fff',
          border: '1px solid #e6e0d6',
          borderRadius: 12,
          padding: '2rem 2.25rem',
          boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
        }}
      >
        <p style={{ margin: 0, fontSize: 13, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#7a6f60' }}>
          Aroma Iceland · Content Studio
        </p>
        <h1 id="studio-setup-title" style={{ margin: '0.4rem 0 1rem', fontSize: 26, lineHeight: 1.25 }}>
          Sanity is not configured yet
        </h1>
        <p style={{ margin: '0 0 1rem' }}>
          The website currently runs on local demonstration content. To use the content studio, create a (free) Sanity
          project and set these environment variables, then restart or redeploy:
        </p>
        <ul style={{ margin: '0 0 1rem', paddingLeft: '1.25rem' }}>
          <li>
            <code style={code}>NEXT_PUBLIC_SANITY_PROJECT_ID</code> – the project id (required)
          </li>
          <li>
            <code style={code}>NEXT_PUBLIC_SANITY_DATASET</code> – usually <code style={code}>production</code>
          </li>
          <li>
            <code style={code}>NEXT_PUBLIC_SANITY_API_VERSION</code> – e.g. <code style={code}>2025-10-01</code>
          </li>
          <li>
            <code style={code}>CONTENT_SOURCE=sanity</code> – makes the website read from Sanity
          </li>
          <li>
            <code style={code}>SANITY_REVALIDATE_SECRET</code> – server-only secret for the publish webhook
          </li>
        </ul>
        <p style={{ margin: 0, color: '#5c5348' }}>
          Also add this site&apos;s URL as a CORS origin (with credentials) in the Sanity project settings. Full
          instructions: <code style={code}>docs/SANITY_GUIDE.md</code>.
        </p>
      </section>
    </main>
  );
}

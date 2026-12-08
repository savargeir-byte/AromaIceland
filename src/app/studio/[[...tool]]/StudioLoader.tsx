'use client';

import dynamic from 'next/dynamic';

/**
 * Loads the Sanity Studio bundle (JS + CSS, incl. its fonts) in the browser only,
 * and only when this component is rendered – i.e. when a project is configured.
 * The setup notice therefore never pulls Studio assets.
 */
const Studio = dynamic(() => import('./StudioClient').then((m) => m.StudioClient), {
  ssr: false,
  loading: () => (
    <p style={{ fontFamily: 'system-ui, sans-serif', padding: '2rem', margin: 0, minHeight: '100vh', background: '#0B1017', color: '#F3F7FB' }}>
      Hleð vefstjórn…
    </p>
  ),
});

export function StudioLoader() {
  return <Studio />;
}

'use client';

/**
 * Client-only Studio mount. This module (and with it the whole Sanity Studio
 * bundle) is only imported by the page when a Sanity project is configured.
 *
 * The Studio opens in the dark Aroma Iceland theme. Users can still switch to
 * light or "system" in the user menu (Appearance); the choice is kept for the
 * session.
 */
import { useState } from 'react';
import { NextStudio } from 'next-sanity/studio/client-component';
import config from '../../../../sanity.config';

type Scheme = 'light' | 'dark';

export function StudioClient() {
  const [scheme, setScheme] = useState<Scheme>('dark');
  return (
    <NextStudio
      config={config}
      scheme={scheme}
      onSchemeChange={(next) => setScheme(next === 'light' ? 'light' : 'dark')}
    />
  );
}
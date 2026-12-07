'use client';

/**
 * Client-only Studio mount. This module (and with it the whole Sanity Studio
 * bundle) is only imported by the page when a Sanity project is configured.
 */
import { NextStudio } from 'next-sanity/studio/client-component';
import config from '../../../../sanity.config';

export function StudioClient() {
  return <NextStudio config={config} />;
}

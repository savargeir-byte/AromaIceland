import type { ReactNode } from 'react';

/**
 * Own root layout for the embedded Sanity Studio. The site's root layout
 * (src/app/layout.tsx) only returns its children; `[locale]/layout.tsx`
 * renders the site's <html>. The Studio is English-only.
 */
export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}

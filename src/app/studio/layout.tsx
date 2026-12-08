import type { ReactNode } from 'react';

/**
 * Own root layout for the embedded Sanity Studio. The site's root layout
 * (src/app/layout.tsx) only returns its children; `[locale]/layout.tsx`
 * renders the site's <html>. The Studio chrome is English (no Icelandic locale pack installed); all custom tools and content labels are Icelandic.
 */
export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="is">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}

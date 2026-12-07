import Link from 'next/link';

/**
 * Fallback 404 for requests outside a locale segment (the proxy redirects most
 * of those to /is). Renders its own <html> because the root layout is pass-through.
 */
export default function GlobalNotFound() {
  return (
    <html lang="is">
      <body style={{ background: '#101014', color: '#f8fafc', fontFamily: 'system-ui, sans-serif', margin: 0 }}>
        <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: '2rem', textAlign: 'center' }}>
          <div>
            <p style={{ letterSpacing: '0.2em', fontSize: 12, color: '#d8b4fe' }}>404</p>
            <h1 style={{ fontWeight: 400, fontSize: 40, margin: '1rem 0' }}>Síða fannst ekki · Page not found</h1>
            <p>
              <Link href="/is" style={{ color: '#d8b4fe' }}>
                Forsíða
              </Link>
              {' · '}
              <Link href="/en" style={{ color: '#d8b4fe' }}>
                Home
              </Link>
            </p>
          </div>
        </main>
      </body>
    </html>
  );
}

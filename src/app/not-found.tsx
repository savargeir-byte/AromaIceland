import Link from 'next/link';

/**
 * Fallback 404 for requests outside a locale segment (the proxy redirects most
 * of those to /is). Renders its own <html> because the root layout is pass-through.
 */
export default function GlobalNotFound() {
  return (
    <html lang="is">
      <body style={{ background: 'radial-gradient(60% 60% at 70% 20%, rgba(144,59,246,0.26), transparent 70%), #07060d', color: '#f6f3fb', fontFamily: 'system-ui, sans-serif', margin: 0 }}>
        <main style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: '2rem', textAlign: 'center' }}>
          <div>
            <p style={{ letterSpacing: '0.2em', fontSize: 12, color: '#a78bfa' }}>404</p>
            <h1 style={{ fontWeight: 400, fontSize: 44, margin: '1rem 0', fontFamily: 'Palatino Linotype, Palatino, Georgia, serif' }}>Síða fannst ekki · Page not found</h1>
            <p>
              <Link href="/is" style={{ color: '#a78bfa' }}>
                Forsíða
              </Link>
              {' · '}
              <Link href="/en" style={{ color: '#a78bfa' }}>
                Home
              </Link>
            </p>
          </div>
        </main>
      </body>
    </html>
  );
}

import { ImageResponse } from 'next/og';
import { hasLocale } from 'next-intl';
import { routing } from '@/i18n/routing';

export const alt = 'Aroma Iceland';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/** Default social sharing image (per locale). Replace with owner photography later via CMS SEO image. */
export default async function OpengraphImage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const sub = hasLocale(routing.locales, locale) && locale === 'en' ? 'Online store' : 'Vefverslun';
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          background: 'radial-gradient(circle at 30% 20%, #3b1f5f 0%, #110d1b 48%, #07060d 100%)',
          color: '#f6f3fb',
        }}
      >
        <div style={{ fontSize: 112, letterSpacing: 28, fontWeight: 400 }}>AROMA</div>
        <div style={{ fontSize: 30, letterSpacing: 22, color: '#a78bfa', marginTop: 8 }}>ICELAND</div>
        <div style={{ fontSize: 26, color: '#b5abc6', marginTop: 48 }}>{sub}</div>
      </div>
    ),
    size,
  );
}

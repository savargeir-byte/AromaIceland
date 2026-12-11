import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import localFont from 'next/font/local';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing, type Locale } from '@/i18n/routing';
import { getContent } from '@/lib/content';
import { publicEnv, siteUrl } from '@/lib/env';
import { serverEnv } from '@/lib/env.server';
import { ConsentManager } from '@/components/layout/consent-manager';
import { googleVerificationToken, robotsFor, SITE_NAME } from '@/lib/seo';
import { DemoBanner } from '@/components/layout/demo-banner';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Analytics } from '@/components/layout/analytics';
import { WhatsAppButton } from '@/components/layout/whatsapp-button';
import { resolveContactChannels } from '@/lib/contact';
import { DraftModeBanner } from '@/components/layout/draft-mode-banner';

/**
 * Fonts are self-hosted (no requests to Google Fonts):
 *  - Geist (SIL OFL 1.1, see src/fonts/geist/OFL.txt) for UI and body text.
 *  - Instrument Serif (SIL OFL 1.1, see src/fonts/instrument-serif/OFL.txt) for the
 *    italic accent words in headlines (`.display-accent`).
 * The owner can later supply licensed brand fonts; swap them in here.
 */
const geist = localFont({
  // Latin subset covers U+0000–00FF, i.e. every Icelandic letter (á ð é í ó ú ý þ æ ö).
  src: [{ path: '../../fonts/geist/geist-latin.woff2', weight: '400 600', style: 'normal' }],
  variable: '--font-geist',
  display: 'swap',
  fallback: ['system-ui', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'],
});

const instrument = localFont({
  src: [
    { path: '../../fonts/instrument-serif/instrument-serif-latin.woff2', weight: '400', style: 'normal' },
    { path: '../../fonts/instrument-serif/instrument-serif-italic-latin.woff2', weight: '400', style: 'italic' },
  ],
  variable: '--font-instrument',
  display: 'swap',
  fallback: ['Iowan Old Style', 'Palatino Linotype', 'Georgia', 'serif'],
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  themeColor: '#05080c',
  colorScheme: 'dark',
  width: 'device-width',
  initialScale: 1,
};

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const settings = await (await getContent()).getSiteSettings(locale);
  // Google Search Console HTML-tag verification (GOOGLE_SITE_VERIFICATION); nothing is rendered when unset.
  const google = googleVerificationToken(serverEnv().GOOGLE_SITE_VERIFICATION);
  return {
    metadataBase: new URL(siteUrl),
    title: { default: SITE_NAME, template: `%s · ${SITE_NAME}` },
    description: settings.description,
    applicationName: SITE_NAME,
    // A static asset (public/icon.svg), not app/icon.svg: that route ran through the Worker on every page view (P0 1102).
    icons: { icon: { url: '/icon.svg', type: 'image/svg+xml' } },
    robots: robotsFor(),
    formatDetection: { telephone: false, email: false, address: false },
    ...(google ? { verification: { google } } : {}),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const content = await getContent();
  const [settings, navigation] = await Promise.all([
    content.getSiteSettings(locale as Locale),
    content.getNavigation(locale as Locale),
  ]);
  const t = await getTranslations({ locale, namespace: 'common' });

  return (
    <html lang={locale} className={`${geist.variable} ${instrument.variable}`}>
      <body className="flex min-h-dvh flex-col bg-ink-900 text-fg">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent-soft focus:px-5 focus:py-2.5 focus:text-sm focus:font-medium focus:text-ink-900"
        >
          {t('skipToContent')}
        </a>
        <NextIntlClientProvider>
          <DraftModeBanner locale={locale} />
          {settings.isDemoContent ? <DemoBanner /> : null}
          <Header navigation={navigation} siteName={settings.siteName} locale={locale as Locale} />
          <main id="main" tabIndex={-1} className="flex-1 outline-none">
            {children}
          </main>
          <Footer navigation={navigation} settings={settings} locale={locale as Locale} />
          <ConsentManager gaId={publicEnv.NEXT_PUBLIC_GA4_ID} />
        </NextIntlClientProvider>
        <WhatsAppButton href={resolveContactChannels(settings.contact).whatsappHref} locale={locale as Locale} />
        <Analytics />
      </body>
    </html>
  );
}

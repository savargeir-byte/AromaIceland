import type { Metadata } from 'next';
import { getContent } from '@/lib/content';
import { buildMetadata, SITE_NAME } from '@/lib/seo';
import { siteUrl } from '@/lib/env';
import { CinematicHero } from '@/components/home/cinematic-hero';
import { HomeSections } from '@/components/home/sections';
import { JsonLd } from '@/components/ui/json-ld';
import { resolveContactChannels } from '@/lib/contact';
import { resolveLocale, type LocaleParams } from './_lib/params';

export async function generateMetadata({ params }: LocaleParams): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const content = await getContent();
  const [home, settings] = await Promise.all([content.getHomePage(locale), content.getSiteSettings(locale)]);
  return buildMetadata({
    locale,
    href: { pathname: '/' },
    title: home.seo.title ?? `${SITE_NAME} – ${settings.tagline}`,
    description: home.seo.description ?? settings.description,
    noIndex: home.seo.noIndex,
    absoluteTitle: true,
  });
}

export default async function HomePage({ params }: LocaleParams) {
  const locale = await resolveLocale(params);
  const content = await getContent();
  const [home, products, categories, faqs, announcements, settings] = await Promise.all([
    content.getHomePage(locale),
    content.getProducts(locale),
    content.getCategories(locale),
    content.getFaqs(locale),
    content.getAnnouncements(locale),
    content.getSiteSettings(locale),
  ]);

  const channels = resolveContactChannels(settings.contact);
  // Organization contact points: phone for customer service, plus the verified business addresses (M10.11).
  const c = settings.contact.verified ? settings.contact : undefined;
  const contactPoints = [
    (channels.e164 || c?.supportEmail) && {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      ...(channels.e164 ? { telephone: channels.e164 } : {}),
      ...(c?.supportEmail ? { email: c.supportEmail } : {}),
      availableLanguage: ['is', 'en'],
    },
    c?.salesEmail && { '@type': 'ContactPoint', contactType: 'sales', email: c.salesEmail, availableLanguage: ['is', 'en'] },
    c?.ordersEmail && { '@type': 'ContactPoint', contactType: 'order inquiries', email: c.ordersEmail, availableLanguage: ['is', 'en'] },
  ].filter(Boolean);
  return (
    <>
      <CinematicHero hero={home.hero} locale={locale} />
      <HomeSections sections={home.sections} data={{ products, categories, faqs, announcements, settings }} locale={locale} />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: SITE_NAME,
          url: `${siteUrl}/${locale}`,
          inLanguage: locale,
        }}
      />
      {/* Organization data: the brand name is always known; legal details only once the owner verified them. */}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: (settings.contact.verified && settings.contact.companyName) || SITE_NAME,
          url: siteUrl,
          // Official logo from the old site (optimised copy, served locally).
          logo: `${siteUrl}/media/site/aroma-iceland-logo.jpg`,
          ...(settings.contact.verified && settings.contact.email ? { email: settings.contact.email } : {}),
          ...(channels.e164 ? { telephone: channels.e164 } : {}),
          ...(contactPoints.length ? { contactPoint: contactPoints } : {}),
          ...(settings.contact.verified && settings.contact.social?.length ? { sameAs: settings.contact.social.map((s) => s.url) } : {}),
        }}
      />
    </>
  );
}

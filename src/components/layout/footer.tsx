import { getTranslations } from 'next-intl/server';
import { Mail, MessageCircle, Phone } from 'lucide-react';
import { resolveContactChannels } from '@/lib/contact';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { Navigation, SiteSettings } from '@/lib/content/types';
import { publicEnv } from '@/lib/env';
import { ConsentSettingsButton } from './consent-manager';
import { LanguageSwitcher } from './language-switcher';
import { Logo } from './logo';

/**
 * Footer: brand + contact on the left, grouped link columns on the right, an
 * engraved steel wordmark, and a quiet legal bar with the language switcher.
 */
export async function Footer({
  navigation,
  settings,
  locale,
}: {
  navigation: Navigation;
  settings: SiteSettings;
  locale: Locale;
}) {
  const t = await getTranslations({ locale, namespace: 'footer' });
  const tc = await getTranslations({ locale, namespace: 'common' });
  const year = new Date().getFullYear();
  const contact = settings.contact;
  const channels = resolveContactChannels(contact);
  const tcontact = await getTranslations({ locale, namespace: 'contact' });
  return (
    <footer className="relative isolate overflow-hidden border-t border-line bg-ink-950">
      <div aria-hidden className="rule-glow absolute inset-x-0 top-0" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_85%_115%,rgb(26_46_70/0.55),transparent_70%),radial-gradient(40%_60%_at_0%_0%,rgb(14_30_50/0.6),transparent_70%)]"
      />
      <div aria-hidden className="grain absolute inset-0 -z-10" />
      <div className="container-page grid gap-12 pb-14 pt-16 md:grid-cols-12 md:pt-20">
        <div className="md:col-span-4">
          <Logo label={`${settings.siteName} – ${tc('home')}`} />
          <p className="mt-6 max-w-xs text-[0.95rem] leading-relaxed text-fg-muted">{settings.tagline}</p>
          {(contact.verified && contact.email) || channels.telHref || channels.whatsappHref ? (
            <address className="mt-6 space-y-1 not-italic">
              {contact.verified && contact.email ? (
                <p>
                  <a
                    href={`mailto:${contact.email}`}
                    className="inline-flex min-h-11 items-center gap-2.5 rounded-full border border-line bg-white/[0.03] px-4 text-sm font-medium text-fg-soft transition-colors hover:border-accent-soft/50 hover:text-fg"
                  >
                    <Mail aria-hidden className="size-4 text-accent-soft" />
                    {contact.email}
                  </a>
                </p>
              ) : null}
              {channels.telHref ? (
                <p>
                  <a
                    href={channels.telHref}
                    data-testid="footer-phone"
                    className="inline-flex min-h-11 items-center gap-2.5 rounded-full border border-line bg-white/[0.03] px-4 text-sm font-medium text-fg-soft transition-colors hover:border-accent-soft/50 hover:text-fg"
                  >
                    <Phone aria-hidden className="size-4 text-accent-soft" />
                    {channels.phoneDisplay}
                  </a>
                </p>
              ) : null}
              {channels.whatsappHref ? (
                <p>
                  <a
                    href={channels.whatsappHref}
                    target="_blank"
                    rel="noopener"
                    data-testid="footer-whatsapp"
                    className="inline-flex min-h-11 items-center gap-2.5 rounded-full border border-line bg-white/[0.03] px-4 text-sm font-medium text-fg-soft transition-colors hover:border-accent-soft/50 hover:text-fg"
                  >
                    <MessageCircle aria-hidden className="size-4 text-accent-soft" />
                    {tcontact('whatsapp')}
                  </a>
                </p>
              ) : null}
            </address>
          ) : null}
        </div>
        <nav aria-label={tc('footerNavigation')} className="grid grid-cols-2 gap-x-8 gap-y-10 sm:grid-cols-3 md:col-span-8 md:pl-8 lg:pl-16">
          {navigation.footer.map((col) => (
            <div key={col.title}>
              <h2 className="mb-4 flex items-start gap-2 text-[0.72rem] font-semibold uppercase leading-snug tracking-[0.2em] text-fg">
                <span aria-hidden className="mt-[0.5em] h-[2px] w-3 shrink-0 rounded-full bg-accent-soft" />
                {col.title}
              </h2>
              <ul className="space-y-0.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="link-sweep inline-flex min-h-10 items-center text-[0.95rem] text-fg-muted transition-colors hover:text-fg">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      {/* Engraved steel wordmark */}
      <div aria-hidden className="container-page select-none overflow-hidden">
        <p className="footer-wordmark whitespace-nowrap pb-2 text-[clamp(2.6rem,10.2vw,10rem)] font-semibold leading-[0.85] tracking-[-0.04em]">
          AROMA ICELAND
        </p>
      </div>
      <div className="border-t border-line bg-ink-950/60">
        <div className="container-page flex flex-col gap-4 py-6 text-sm text-fg-muted md:flex-row md:items-center md:justify-between">
          <p className="max-w-3xl">
            <span className="text-fg-soft">{t('rights', { year })}</span>
            <span aria-hidden className="mx-2 text-fg-subtle">
              ·
            </span>
            {navigation.footerNote}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <ConsentSettingsButton gaId={publicEnv.NEXT_PUBLIC_GA4_ID} className="inline-flex min-h-10 items-center text-fg-muted underline-offset-2 hover:text-fg hover:underline" />
            <span className="text-fg-subtle">{t('language')}</span>
            <LanguageSwitcher />
          </div>
        </div>
        {/* Developer credit: deliberately small and quiet, same text in every language. */}
        <div className="container-page pb-5 pt-1 text-center md:text-right">
          <p className="text-[0.72rem] tracking-[0.04em] text-fg-subtle" data-testid="developer-credit">
            Powered by{' '}
            <a
              href="https://iceveflausnir.is"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-6 items-center rounded-sm text-fg-muted underline decoration-line underline-offset-4 transition-colors duration-200 hover:text-accent-soft hover:decoration-accent-soft focus-visible:text-accent-soft"
            >
              Iceveflausnir.is
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}

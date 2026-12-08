import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import type { Navigation, SiteSettings } from '@/lib/content/types';
import { LanguageSwitcher } from './language-switcher';
import { Logo } from './logo';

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
  return (
    <footer className="relative isolate mt-24 overflow-hidden border-t border-line bg-ink-950">
      <div aria-hidden className="rule-glow absolute inset-x-0 top-0" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-[radial-gradient(60%_80%_at_85%_110%,rgb(88_28_135/0.45),transparent_70%),radial-gradient(40%_60%_at_0%_0%,rgb(147_51_234/0.12),transparent_70%)]" />
      <div aria-hidden className="grain absolute inset-0 -z-10" />
      <div className="container-page grid gap-12 pb-12 pt-20 md:grid-cols-12">
        <div className="md:col-span-4">
          <Logo label={`${settings.siteName} – ${tc('home')}`} />
          <p className="mt-6 max-w-xs text-fg-muted">{settings.tagline}</p>
          {contact.verified ? (
            <address className="mt-6 space-y-1 not-italic text-fg-muted">
              {contact.email ? (
                <p>
                  <a href={`mailto:${contact.email}`} className="inline-flex min-h-11 items-center underline decoration-accent-soft/40 underline-offset-4 hover:text-fg hover:decoration-accent-soft">
                    {contact.email}
                  </a>
                </p>
              ) : null}
              {contact.phone ? (
                <p>
                  <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="inline-flex min-h-11 items-center hover:text-fg">
                    {contact.phone}
                  </a>
                </p>
              ) : null}
            </address>
          ) : null}
        </div>
        <nav aria-label={tc('footerNavigation')} className="grid grid-cols-2 gap-10 sm:grid-cols-3 md:col-span-8">
          {navigation.footer.map((col) => (
            <div key={col.title}>
              <h2 className="eyebrow mb-4 text-fg-subtle">{col.title}</h2>
              <ul>
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="inline-flex min-h-10 items-center text-fg-muted transition-colors hover:text-fg">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      {/* Oversized editorial wordmark */}
      <div aria-hidden className="container-page select-none overflow-hidden">
        <p className="whitespace-nowrap pb-4 font-display text-[clamp(3rem,10.6vw,10.5rem)] italic leading-[0.9] tracking-[-0.03em] text-transparent [-webkit-text-stroke:1px_rgb(192_132_252/0.4)]">
          Aroma Iceland
        </p>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-4 py-6 text-sm text-fg-subtle md:flex-row md:items-center md:justify-between">
          <p>
            {t('rights', { year })} · {navigation.footerNote}
          </p>
          <div className="flex items-center gap-3">
            <span>{t('language')}</span>
            <LanguageSwitcher />
          </div>
        </div>
      </div>
    </footer>
  );
}

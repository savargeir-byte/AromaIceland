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
    <footer className="relative mt-24 border-t border-line bg-ink-950">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgb(168_85_247/0.5),transparent)]" />
      <div className="container-page grid gap-12 py-16 md:grid-cols-12">
        <div className="md:col-span-4">
          <Logo label={`${settings.siteName} – ${tc('home')}`} />
          <p className="mt-6 max-w-xs text-sm text-fg-muted">{settings.tagline}</p>
          {contact.verified ? (
            <address className="mt-6 space-y-1 text-sm not-italic text-fg-muted">
              {contact.email ? (
                <p>
                  <a href={`mailto:${contact.email}`} className="hover:text-fg">
                    {contact.email}
                  </a>
                </p>
              ) : null}
              {contact.phone ? (
                <p>
                  <a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="hover:text-fg">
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
              <h2 className="eyebrow mb-5 text-fg-subtle">{col.title}</h2>
              <ul className="space-y-3">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="text-sm text-fg-muted transition-colors hover:text-fg">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-4 py-6 text-xs text-fg-subtle md:flex-row md:items-center md:justify-between">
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

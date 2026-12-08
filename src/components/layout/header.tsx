import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/routing';
import type { Navigation } from '@/lib/content/types';
import { BagButton } from './bag-button';
import { DesktopNav } from './desktop-nav';
import { HeaderShell } from './header-shell';
import { LanguageSwitcher } from './language-switcher';
import { Logo } from './logo';
import { MobileNav } from './mobile-nav';
import { SearchDialog } from './search-dialog';

export async function Header({ navigation, siteName, locale }: { navigation: Navigation; siteName: string; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'common' });
  return (
    <HeaderShell>
      <div className="container-page flex h-[var(--header-h)] items-center justify-between gap-4 lg:gap-6">
        <div className="flex items-center gap-1 lg:hidden">
          <MobileNav items={navigation.main} label={t('mainNavigation')} />
        </div>
        <Logo label={`${siteName} – ${t('home')}`} className="max-lg:absolute max-lg:left-1/2 max-lg:-translate-x-1/2" />
        <DesktopNav items={navigation.main} label={t('mainNavigation')} />
        <div className="flex items-center gap-0.5 sm:gap-1">
          <LanguageSwitcher className="mr-1.5 hidden sm:flex" />
          <SearchDialog />
          <BagButton />
        </div>
      </div>
    </HeaderShell>
  );
}

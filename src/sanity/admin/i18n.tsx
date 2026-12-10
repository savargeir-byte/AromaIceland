import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

/**
 * Language of the owner tools (navigation, dashboard, orders, product list).
 * Chosen in the user menu and kept in this browser only. Sanity's own chrome
 * and the field labels in the document editor are not affected.
 */
export type AdminLocale = 'is' | 'en';

const STORAGE_KEY = 'aroma-admin-locale';

function readStored(): AdminLocale {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'is';
  } catch {
    return 'is';
  }
}

type Ctx = { locale: AdminLocale; setLocale: (l: AdminLocale) => void };
const AdminLocaleContext = createContext<Ctx>({
  locale: 'is',
  setLocale: () => undefined,
});

export function AdminLocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setState] = useState<AdminLocale>(() => (typeof window === 'undefined' ? 'is' : readStored()));
  const setLocale = useCallback((l: AdminLocale) => {
    setState(l);
    try {
      window.localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* private mode: the choice lasts for this session only */
    }
  }, []);
  const value = useMemo(() => ({ locale, setLocale }), [locale, setLocale]);
  return <AdminLocaleContext.Provider value={value}>{children}</AdminLocaleContext.Provider>;
}

export const useAdminLocale = () => useContext(AdminLocaleContext);

/** `t('Vörur', 'Products')` – Icelandic first, English second, inline like the site's `{ is, en }` content. */
export function useT() {
  const { locale } = useAdminLocale();
  return useCallback((is: string, en: string) => (locale === 'en' ? en : is), [locale]);
}

/** Pick from a `{ is, en }` label. */
export const pick = (label: { is: string; en: string }, locale: AdminLocale) => label[locale];

/** English titles for the Studio tools (tool titles themselves are Icelandic URL-stable names). */
export const TOOL_TITLES_EN: Record<string, string> = {
  yfirlit: 'Dashboard',
  pantanir: 'Orders',
  vorur: 'Products',
  flokkar: 'Categories',
  efni: 'Content',
  myndasafn: 'Media',
  thydingar: 'Translations',
  seo: 'SEO',
  forskodun: 'Preview',
  hjalp: 'Help',
};

/** English for the Icelandic label maps in lib/content-health (document types, publication state). */
export const TYPE_LABELS_EN: Record<string, string> = {
  product: 'Product',
  category: 'Category',
  page: 'Page',
  faqItem: 'Question',
  announcement: 'Announcement',
  homePage: 'Homepage',
  siteSettings: 'Settings',
  navigation: 'Menu',
  footer: 'Footer',
  contactInfo: 'Contact details',
};

export const PUBLICATION_LABELS_EN: Record<'published' | 'changed' | 'draft', string> = {
  published: 'Published',
  changed: 'Published, unpublished changes',
  draft: 'Draft',
};

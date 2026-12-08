'use client';

import { useEffect, useRef } from 'react';
import { Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import type { NavItem } from '@/lib/content/types';
import { LanguageSwitcher } from './language-switcher';

/** Mobile navigation drawer built on native <dialog> (focus trap, Esc, inert background for free). */
export function MobileNav({ items, label }: { items: NavItem[]; label: string }) {
  const t = useTranslations('common');
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    ref.current?.close();
  }, [pathname]);

  const close = () => ref.current?.close();

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="inline-flex size-11 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-white/[0.06] hover:text-fg"
        aria-label={t('openMenu')}
        aria-haspopup="dialog"
        data-testid="mobile-menu-button"
      >
        <Menu aria-hidden className="size-5" strokeWidth={1.6} />
      </button>
      <dialog
        ref={ref}
        aria-label={label}
        data-testid="mobile-menu"
        className="m-0 ml-auto h-dvh max-h-none w-[min(26rem,90vw)] max-w-none border-l border-line bg-ink-900 bg-[radial-gradient(90%_50%_at_100%_0%,rgb(147_51_234/0.3),transparent_70%),radial-gradient(80%_40%_at_0%_100%,rgb(88_28_135/0.35),transparent_70%)] p-0 text-fg open:animate-[drawer-in_0.45s_var(--ease-premium)]"
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-[var(--header-h)] items-center justify-between border-b border-line px-6">
            <span className="eyebrow">{t('menu')}</span>
            <button
              type="button"
              onClick={close}
              className="inline-flex size-11 items-center justify-center rounded-full text-fg-muted hover:bg-white/[0.06] hover:text-fg"
              aria-label={t('closeMenu')}
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <nav aria-label={label} className="flex-1 overflow-y-auto px-6 py-6">
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.label}>
                  {item.children?.length ? (
                    <div className="py-2">
                      <Link href={item.href} onClick={close} className="block py-2 font-display text-3xl text-fg">
                        {item.label}
                      </Link>
                      <ul className="mt-1 space-y-0.5 border-l border-line pl-4">
                        {item.children.map((c) => (
                          <li key={c.label}>
                            <Link href={c.href} onClick={close} className="flex min-h-11 items-center text-fg-muted hover:text-fg">
                              {c.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <Link href={item.href} onClick={close} className="block py-2.5 font-display text-3xl text-fg transition-colors hover:text-accent-pale">
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <div className="space-y-4 border-t border-line px-6 py-6">
            <div className="flex gap-3 text-sm">
              <Link href="/search" onClick={close} className="inline-flex min-h-11 items-center text-fg-muted hover:text-fg">
                {t('search')}
              </Link>
              <span aria-hidden className="text-fg-subtle">
                ·
              </span>
              <Link href="/bag" onClick={close} className="inline-flex min-h-11 items-center text-fg-muted hover:text-fg">
                {t('bag')}
              </Link>
            </div>
            <LanguageSwitcher variant="full" />
          </div>
        </div>
      </dialog>
    </div>
  );
}

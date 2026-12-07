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
        className="inline-flex size-10 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-white/[0.06] hover:text-fg"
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
        className="m-0 ml-auto h-dvh max-h-none w-[min(24rem,88vw)] max-w-none border-l border-line bg-ink-800 p-0 text-fg open:animate-[drawer-in_0.35s_var(--ease-premium)]"
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
      >
        <style>{`@keyframes drawer-in{from{transform:translateX(100%)}to{transform:none}}`}</style>
        <div className="flex h-full flex-col">
          <div className="flex h-[var(--header-h)] items-center justify-between border-b border-line px-6">
            <span className="eyebrow">{t('menu')}</span>
            <button
              type="button"
              onClick={close}
              className="inline-flex size-10 items-center justify-center rounded-full text-fg-muted hover:bg-white/[0.06] hover:text-fg"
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
                      <Link href={item.href} onClick={close} className="block py-2 font-display text-2xl text-fg">
                        {item.label}
                      </Link>
                      <ul className="mt-1 space-y-0.5 border-l border-line pl-4">
                        {item.children.map((c) => (
                          <li key={c.label}>
                            <Link href={c.href} onClick={close} className="block py-2 text-fg-muted hover:text-fg">
                              {c.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <Link href={item.href} onClick={close} className="block py-2.5 font-display text-2xl text-fg">
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
          <div className="space-y-4 border-t border-line px-6 py-6">
            <div className="flex gap-3 text-sm">
              <Link href="/search" onClick={close} className="text-fg-muted hover:text-fg">
                {t('search')}
              </Link>
              <span aria-hidden className="text-fg-subtle">
                ·
              </span>
              <Link href="/bag" onClick={close} className="text-fg-muted hover:text-fg">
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

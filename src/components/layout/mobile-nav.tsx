'use client';

import { useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { ArrowRight, Menu, Search, ShoppingBag, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import type { NavItem } from '@/lib/content/types';
import { cn } from '@/lib/cn';
import { LanguageSwitcher } from './language-switcher';
import { activeNavIndex } from './desktop-nav';

/** Mobile navigation drawer built on native <dialog> (focus trap, Esc, inert background for free). */
export function MobileNav({ items, label }: { items: NavItem[]; label: string }) {
  const t = useTranslations('common');
  const ref = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const { slug } = useParams<{ slug?: string }>();
  const activeIndex = activeNavIndex(items, pathname, slug);

  useEffect(() => {
    ref.current?.close();
  }, [pathname]);

  const close = () => ref.current?.close();

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="inline-flex size-11 items-center justify-center rounded-full text-fg-soft transition-colors hover:bg-white/[0.08] hover:text-fg"
        aria-label={t('openMenu')}
        aria-haspopup="dialog"
        data-testid="mobile-menu-button"
      >
        <Menu aria-hidden className="size-5" strokeWidth={1.7} />
      </button>
      <dialog
        ref={ref}
        aria-label={label}
        data-testid="mobile-menu"
        className="m-0 ml-auto h-dvh max-h-none w-[min(24rem,92vw)] max-w-none border-l border-line-strong bg-ink-900 bg-[radial-gradient(90%_45%_at_100%_0%,rgb(26_46_70/0.7),transparent_70%),radial-gradient(80%_40%_at_0%_100%,rgb(14_30_50/0.8),transparent_70%)] p-0 text-fg shadow-[-30px_0_80px_-20px_rgb(0_0_0/0.9)] open:animate-[drawer-in_0.45s_var(--ease-premium)]"
        onClick={(e) => {
          if (e.target === ref.current) close();
        }}
      >
        <div className="flex h-full flex-col">
          <div className="flex h-[var(--header-h)] items-center justify-between border-b border-line px-5">
            <span className="eyebrow">{t('menu')}</span>
            <button
              type="button"
              onClick={close}
              className="inline-flex size-11 items-center justify-center rounded-full border border-line text-fg-soft hover:bg-white/[0.08] hover:text-fg"
              aria-label={t('closeMenu')}
            >
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <nav aria-label={label} className="flex-1 overflow-y-auto px-3 py-4">
            <ul className="space-y-0.5">
              {items.map((item, i) => {
                const active = i === activeIndex;
                const row = cn(
                  'group flex min-h-13 items-center justify-between gap-3 rounded-2xl px-3 text-[1.35rem] font-semibold tracking-[-0.02em] transition-colors',
                  active ? 'bg-accent/10 text-fg shadow-[inset_2px_0_0_var(--color-accent-soft)]' : 'text-fg-soft hover:bg-white/[0.05] hover:text-fg',
                );
                return (
                  <li key={item.label}>
                    <Link href={item.href} onClick={close} className={row} aria-current={active && !item.children?.length ? 'page' : undefined}>
                      {item.label}
                      <ArrowRight aria-hidden className="size-4 text-fg-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-accent-soft" />
                    </Link>
                    {item.children?.length ? (
                      <ul className="mb-2 ml-3 mt-0.5 space-y-0.5 border-l border-line pl-3">
                        {item.children.map((c) => (
                          <li key={c.label}>
                            <Link href={c.href} onClick={close} className="flex min-h-11 items-center rounded-xl px-3 text-[0.95rem] text-fg-muted transition-colors hover:bg-white/[0.05] hover:text-fg">
                              {c.label}
                            </Link>
                            {c.children?.length ? (
                              <ul className="ml-3 space-y-0.5 border-l border-line/70 pl-3">
                                {c.children.map((g) => (
                                  <li key={g.label}>
                                    <Link href={g.href} onClick={close} className="flex min-h-11 items-center rounded-xl px-3 text-sm text-fg-subtle transition-colors hover:bg-white/[0.05] hover:text-fg">
                                      {g.label}
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="space-y-4 border-t border-line bg-ink-950/40 px-5 py-5">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <Link href="/search" onClick={close} className="btn-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-medium">
                <Search aria-hidden className="size-4" />
                {t('search')}
              </Link>
              <Link href="/bag" onClick={close} className="btn-secondary inline-flex min-h-11 items-center justify-center gap-2 rounded-full font-medium">
                <ShoppingBag aria-hidden className="size-4" />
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

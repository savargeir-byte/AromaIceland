'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import type { NavItem } from '@/lib/content/types';
import { cn } from '@/lib/cn';

/** True when the current route belongs to this menu entry (product pages count as "Shop"). */
/** The template with its params filled in, e.g. "/categories/tilbod". */
const filled = (href: NavItem['href']) => ('params' in href && href.params?.slug ? href.pathname.replace('[slug]', String(href.params.slug)) : href.pathname);

// usePathname gives the route template ("/categories/[slug]") or, while prerendering a
// localized route, the internal path itself ("/categories/tilbod"); accept both.
const matches = (href: NavItem['href'], pathname: string, slug?: string) =>
  pathname === filled(href) || (href.pathname === pathname && (!('params' in href) || href.params?.slug === slug));

/** Index of the menu item for the current page: a direct link (e.g. "Offers") wins over a dropdown that also lists it. */
export function activeNavIndex(items: NavItem[], pathname: string, slug?: string): number {
  const direct = items.findIndex(
    (i) => !i.children?.length && (matches(i.href, pathname, slug) || (i.href.pathname === '/products' && pathname.startsWith('/products/'))),
  );
  return direct >= 0
    ? direct
    : items.findIndex((i) => i.children?.some((c) => matches(c.href, pathname, slug) || c.children?.some((g) => matches(g.href, pathname, slug))));
}

const linkCls =
  'nav-link relative inline-flex h-10 items-center gap-1 rounded-full px-3.5 text-[0.9rem] font-medium transition-[color,background-color] duration-300 ' +
  'after:absolute after:inset-x-3.5 after:bottom-1 after:h-[2px] after:origin-center after:rounded-full after:bg-accent-soft after:transition-transform after:duration-500 ' +
  'hover:bg-white/[0.045] hover:text-fg hover:after:scale-x-100';

const state = (active: boolean) =>
  active ? 'text-fg after:scale-x-100 after:shadow-[0_0_12px_rgb(143_184_222/0.8)]' : 'text-fg-muted after:scale-x-0';

function Dropdown({ item, active }: { item: NavItem; active: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  const id = useId();
  const t = useTranslations('common');
  const pathname = usePathname();
  const params = useParams<{ slug?: string }>();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        ref.current?.querySelector('button')?.focus();
      }
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <li
      ref={ref}
      className="relative"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setOpen(false);
      }}
    >
      <button type="button" className={cn(linkCls, state(active || open))} aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
        {item.label}
        <ChevronDown aria-hidden className={cn('size-3.5 transition-transform duration-300', open && 'rotate-180')} />
      </button>
      <div id={id} hidden={!open} className="absolute left-1/2 top-full z-50 w-64 -translate-x-1/2 pt-2 [&>ul]:max-h-[70vh] [&>ul]:overflow-y-auto">
        <ul
          aria-label={t('submenu', { label: item.label })}
          className="card-surface overflow-hidden p-1.5 shadow-[0_30px_80px_-20px_rgb(0_0_0/0.9),0_0_0_1px_rgb(143_184_222/0.08)] motion-safe:animate-[dialog-in_0.25s_var(--ease-premium)]"
        >
          {item.children?.map((c) => {
            const current = matches(c.href, pathname, params.slug);
            return (
              <li key={c.label}>
                <Link
                  href={c.href}
                  onClick={() => setOpen(false)}
                  aria-current={current ? 'page' : undefined}
                  className={cn(
                    'block rounded-xl px-4 py-2.5 text-sm transition-colors hover:bg-white/[0.06] hover:text-fg',
                    current ? 'bg-accent/10 text-fg' : 'text-fg-muted',
                  )}
                >
                  {c.label}
                </Link>
                {c.children?.length ? (
                  // Subcategories, indented under their parent.
                  <ul className="mb-1 ml-4 border-l border-line pl-2">
                    {c.children.map((g) => {
                      const sub = matches(g.href, pathname, params.slug);
                      return (
                        <li key={g.label}>
                          <Link
                            href={g.href}
                            onClick={() => setOpen(false)}
                            aria-current={sub ? 'page' : undefined}
                            className={cn(
                              'block rounded-lg px-3 py-2 text-[0.82rem] transition-colors hover:bg-white/[0.06] hover:text-fg',
                              sub ? 'bg-accent/10 text-fg' : 'text-fg-subtle',
                            )}
                          >
                            {g.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            );
          })}
          <li className="mt-1 border-t border-line pt-1">
            <Link
              href={item.href}
              onClick={() => setOpen(false)}
              className="block rounded-xl px-4 py-2.5 text-sm font-medium text-accent-soft transition-colors hover:bg-white/[0.06]"
            >
              {t('viewAll')}
            </Link>
          </li>
        </ul>
      </div>
    </li>
  );
}

export function DesktopNav({ items, label }: { items: NavItem[]; label: string }) {
  const pathname = usePathname();
  const { slug } = useParams<{ slug?: string }>();
  const activeIndex = activeNavIndex(items, pathname, slug);
  return (
    <nav aria-label={label} className="hidden lg:block">
      <ul className="flex items-center gap-0.5">
        {items.map((item, i) => {
          const active = i === activeIndex;
          return item.children?.length ? (
            <Dropdown key={item.label} item={item} active={active} />
          ) : (
            <li key={item.label}>
              <Link href={item.href} className={cn(linkCls, state(active))} aria-current={active ? 'page' : undefined}>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

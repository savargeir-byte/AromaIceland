'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { NavItem } from '@/lib/content/types';
import { cn } from '@/lib/cn';

const linkCls =
  'relative inline-flex h-10 items-center gap-1 px-3 text-sm text-fg-muted transition-colors hover:text-fg ' +
  'after:absolute after:inset-x-3 after:bottom-1.5 after:h-px after:origin-left after:scale-x-0 after:bg-accent-soft/70 after:transition-transform after:duration-500 hover:after:scale-x-100';

function Dropdown({ item }: { item: NavItem }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLLIElement>(null);
  const id = useId();
  const t = useTranslations('common');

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
      <button
        type="button"
        className={linkCls}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
      >
        {item.label}
        <ChevronDown aria-hidden className={cn('size-3.5 transition-transform duration-300', open && 'rotate-180')} />
      </button>
      <div
        id={id}
        hidden={!open}
        className="absolute left-1/2 top-full z-50 w-64 -translate-x-1/2 pt-2"
      >
        <ul aria-label={t('submenu', { label: item.label })} className="card-surface overflow-hidden p-2 shadow-2xl shadow-black/60">
          {item.children?.map((c) => (
            <li key={c.label}>
              <Link
                href={c.href}
                onClick={() => setOpen(false)}
                className="block rounded-xl px-4 py-2.5 text-sm text-fg-muted transition-colors hover:bg-white/[0.05] hover:text-fg"
              >
                {c.label}
              </Link>
            </li>
          ))}
          <li className="mt-1 border-t border-line pt-1">
            <Link
              href={item.href}
              onClick={() => setOpen(false)}
              className="block rounded-xl px-4 py-2.5 text-sm text-accent-soft transition-colors hover:bg-white/[0.05]"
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
  return (
    <nav aria-label={label} className="hidden lg:block">
      <ul className="flex items-center">
        {items.map((item) =>
          item.children?.length ? (
            <Dropdown key={item.label} item={item} />
          ) : (
            <li key={item.label}>
              <Link href={item.href} className={linkCls}>
                {item.label}
              </Link>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}

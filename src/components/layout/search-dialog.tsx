'use client';

import { useRef } from 'react';
import { Search, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { getPathname } from '@/i18n/navigation';

export function SearchDialog() {
  const t = useTranslations('common');
  const locale = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const action = getPathname({ locale, href: '/search' });

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="inline-flex size-11 items-center justify-center rounded-full text-fg-soft transition-colors hover:bg-white/[0.08] hover:text-fg"
        aria-label={t('openSearch')}
        aria-haspopup="dialog"
      >
        <Search aria-hidden className="size-[1.15rem]" strokeWidth={1.6} />
      </button>
      <dialog
        ref={ref}
        aria-label={t('search')}
        className="m-0 mx-auto mt-[12vh] w-[min(44rem,calc(100%-2rem))] max-w-none overflow-hidden rounded-[1.75rem] border border-line-strong bg-ink-800 bg-[radial-gradient(80%_120%_at_0%_0%,rgb(26_46_70/0.6),transparent_60%)] p-0 text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.06),0_40px_120px_-30px_rgb(91_141_184/0.4)] open:animate-[dialog-in_0.4s_var(--ease-premium)]"
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
      >
        <form action={action} method="get" role="search" className="flex items-center gap-3 p-4 pl-6">
          <Search aria-hidden className="size-5 shrink-0 text-accent-soft" strokeWidth={1.6} />
          <label htmlFor="site-search" className="sr-only">
            {t('search')}
          </label>
          <input
            id="site-search"
            name="term"
            type="search"
            autoComplete="off"
            required
            minLength={2}
            maxLength={100}
            placeholder={t('searchPlaceholder')}
            className="h-14 min-w-0 flex-1 bg-transparent font-display text-2xl tracking-[-0.02em] outline-none placeholder:text-fg-subtle"
          />
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="inline-flex size-10 items-center justify-center rounded-full text-fg-muted hover:bg-white/[0.06] hover:text-fg"
            aria-label={t('close')}
          >
            <X aria-hidden className="size-5" />
          </button>
        </form>
      </dialog>
    </>
  );
}

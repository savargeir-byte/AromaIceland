'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { buttonClasses } from '@/components/ui/button';
import {
  CONSENT_OPEN_EVENT,
  loadGa4,
  parseGa4Id,
  readConsent,
  revokeGa4,
  writeConsent,
  type ConsentChoice,
  type GtagDocument,
  type GtagWindow,
} from '@/lib/consent';

/**
 * Cookie banner + GA4 loader (M10.4). Renders only when NEXT_PUBLIC_GA4_ID is a valid id; with no id
 * nothing is shown and nothing loads. No Google request is made until the visitor presses Accept.
 * Accept and Reject are equally prominent (same style and size). The choice is remembered for 12
 * months and can be changed from the footer or the cookies page (CONSENT_OPEN_EVENT).
 */
export function ConsentManager({ gaId }: { gaId: string }) {
  const id = parseGa4Id(gaId);
  const t = useTranslations('consent');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const apply = useCallback(
    (choice: ConsentChoice) => {
      if (!id) return;
      if (choice === 'granted') loadGa4(id, window as unknown as GtagWindow, document as unknown as GtagDocument);
      else revokeGa4(id, window as unknown as GtagWindow, document, window.location.hostname);
    },
    [id],
  );

  useEffect(() => {
    if (!id) return;
    const saved = readConsent(window.localStorage);
    if (saved) apply(saved);
    // Deferred so the banner is not a state update inside the effect body.
    const timer = window.setTimeout(() => setOpen(saved === null), 0);
    const reopen = () => setOpen(true);
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
    };
  }, [id, apply]);

  // Publish the banner height so the floating WhatsApp button stays above it.
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!open || !el) {
      root.style.removeProperty('--consent-h');
      return;
    }
    const sync = () => root.style.setProperty('--consent-h', `${el.offsetHeight}px`);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty('--consent-h');
    };
  }, [open]);

  if (!id || !open) return null;

  const choose = (choice: ConsentChoice) => {
    writeConsent(window.localStorage, choice);
    apply(choice);
    setOpen(false);
  };

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-labelledby="consent-title"
      data-testid="consent-banner"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-ink-950/95 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] shadow-[0_-12px_32px_-12px_rgb(0_0_0/0.7)] backdrop-blur print:hidden"
    >
      <div className="container-page flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="max-w-3xl text-sm text-fg-muted">
          <p id="consent-title" className="font-semibold text-fg">
            {t('title')}
          </p>
          <p className="mt-1">
            {t('body')}{' '}
            <Link href={{ pathname: '/cookies' }} className="underline underline-offset-2 hover:text-fg">
              {t('learnMore')}
            </Link>
          </p>
        </div>
        <div className="flex shrink-0 gap-3">
          <button type="button" className={buttonClasses('secondary', 'md', 'flex-1 md:w-36 md:flex-none')} onClick={() => choose('denied')} data-testid="consent-reject">
            {t('reject')}
          </button>
          <button type="button" className={buttonClasses('secondary', 'md', 'flex-1 md:w-36 md:flex-none')} onClick={() => choose('granted')} data-testid="consent-accept">
            {t('accept')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Button/link that reopens the banner so the visitor can change or withdraw consent. */
export function ConsentSettingsButton({ gaId, className, variant = 'link' }: { gaId: string; className?: string; variant?: 'link' | 'button' }) {
  const t = useTranslations('consent');
  if (!parseGa4Id(gaId)) return null;
  const open = () => window.dispatchEvent(new Event(CONSENT_OPEN_EVENT));
  return (
    <button
      type="button"
      onClick={open}
      data-testid="consent-settings"
      className={variant === 'button' ? buttonClasses('secondary', 'md', className) : className}
    >
      {t('settings')}
    </button>
  );
}

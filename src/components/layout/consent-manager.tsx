'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { buttonClasses } from '@/components/ui/button';
import { classifyPage } from '@/lib/analytics/page-type';
import {
  CONSENT_OPEN_EVENT,
  loadGa4,
  parseGa4Id,
  readConsent,
  revokeGa4,
  trackPageView,
  writeConsent,
  type ConsentChoice,
  type GtagDocument,
  type GtagWindow,
} from '@/lib/consent';

/**
 * Cookie banner + GA4 loader (M10.4). The measurement id comes from the CMS at runtime
 * (/api/analytics-config, fallback `gaId` from the build); with no id the banner does not open by
 * itself and nothing loads. No Google request is made until the visitor accepts analytics, either
 * with "Accept all" or by ticking it under "Customize" (never preselected). "Reject all",
 * "Customize" and "Accept all" share one style and size. The choice is remembered for 12 months and
 * can be changed or withdrawn any time from the footer or the cookies page (CONSENT_OPEN_EVENT).
 * Page views are sent manually with a sanitized URL (src/lib/analytics/page-type.ts).
 */
export function ConsentManager({ gaId }: { gaId: string }) {
  const t = useTranslations('consent');
  const pathname = usePathname();
  const [id, setId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState(false);
  const [analyticsOn, setAnalyticsOn] = useState(false);
  const [granted, setGranted] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const lastPath = useRef<string | null>(null);

  // Runtime id from the CMS. Never inside an iframe (CMS preview) and never in the Studio.
  useEffect(() => {
    if (window.top !== window.self || window.location.pathname.startsWith('/studio')) return;
    let alive = true;
    fetch('/api/analytics-config', { credentials: 'omit' })
      .then((r) => (r.ok ? (r.json() as Promise<{ ga4Id?: string | null }>) : null))
      .then((cfg) => alive && setId(cfg ? parseGa4Id(cfg.ga4Id) : parseGa4Id(gaId)))
      .catch(() => alive && setId(parseGa4Id(gaId)));
    return () => {
      alive = false;
    };
  }, [gaId]);

  const apply = useCallback(
    (choice: ConsentChoice) => {
      if (!id) return;
      if (choice === 'granted') loadGa4(id, window as unknown as GtagWindow, document as unknown as GtagDocument);
      else revokeGa4(id, window as unknown as GtagWindow, document, window.location.hostname);
      setGranted(choice === 'granted');
    },
    [id],
  );

  useEffect(() => {
    const reopen = () => {
      setAnalyticsOn(readConsent(window.localStorage) === 'granted');
      setCustom(false);
      setOpen(true);
    };
    window.addEventListener(CONSENT_OPEN_EVENT, reopen);
    if (!id) return () => window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
    const saved = readConsent(window.localStorage);
    // Deferred so neither is a state update inside the effect body.
    const timer = window.setTimeout(() => {
      if (saved) apply(saved);
      setOpen(saved === null);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(CONSENT_OPEN_EVENT, reopen);
    };
  }, [id, apply]);

  // One sanitized page view per page (first load and every client-side navigation).
  useEffect(() => {
    if (!id || !granted || !pathname || lastPath.current === pathname) return;
    const page = classifyPage(pathname);
    if (!page) return;
    const referrer = lastPath.current === null ? document.referrer : window.location.origin;
    lastPath.current = pathname;
    trackPageView(id, window as unknown as GtagWindow, page, window.location.origin, referrer);
  }, [id, granted, pathname]);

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

  if (!open) return null;

  const choose = (choice: ConsentChoice) => {
    writeConsent(window.localStorage, choice);
    if (choice === 'denied') lastPath.current = null;
    apply(choice);
    setOpen(false);
    setCustom(false);
  };
  const button = buttonClasses('secondary', 'md', 'flex-1 md:w-40 md:flex-none');

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="false"
      aria-labelledby="consent-title"
      data-testid="consent-banner"
      className="fixed inset-x-0 bottom-0 z-40 max-h-[85dvh] overflow-y-auto border-t border-line bg-ink-950/95 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom,0px))] shadow-[0_-12px_32px_-12px_rgb(0_0_0/0.7)] backdrop-blur print:hidden"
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
          {custom && (
            <fieldset className="mt-3 space-y-3" data-testid="consent-custom">
              <legend className="sr-only">{t('customize')}</legend>
              <label className="flex items-start gap-3">
                <input type="checkbox" checked disabled className="mt-1 size-5 shrink-0" />
                <span>
                  <span className="font-medium text-fg">{t('necessary')}</span> {t('necessaryBody')}
                </span>
              </label>
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={analyticsOn}
                  disabled={!id}
                  onChange={(e) => setAnalyticsOn(e.target.checked)}
                  className="mt-1 size-5 shrink-0"
                  data-testid="consent-analytics"
                />
                <span>
                  <span className="font-medium text-fg">{t('analytics')}</span> {t('analyticsBody')}
                </span>
              </label>
            </fieldset>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <button type="button" className={button} onClick={() => choose('denied')} data-testid="consent-reject">
            {t('reject')}
          </button>
          {custom ? (
            <button type="button" className={button} onClick={() => choose(analyticsOn ? 'granted' : 'denied')} data-testid="consent-save">
              {t('save')}
            </button>
          ) : (
            <button type="button" className={button} onClick={() => setCustom(true)} data-testid="consent-customize">
              {t('customize')}
            </button>
          )}
          <button type="button" className={button} onClick={() => choose('granted')} data-testid="consent-accept">
            {t('accept')}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Button/link that reopens the banner so the visitor can change or withdraw consent. Always shown. */
export function ConsentSettingsButton({ className, variant = 'link' }: { gaId?: string; className?: string; variant?: 'link' | 'button' }) {
  const t = useTranslations('consent');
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

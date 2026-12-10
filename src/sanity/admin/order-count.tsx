import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CMS_ORDER_SUMMARY_URL, openCountFromSummary } from '../lib/orders';

export { badgeText } from '../lib/orders';

/**
 * Number of orders that still need fulfilment, read from the CMS (orders are
 * never stored in Sanity) and shared by the header, the bottom navigation, the
 * dashboard and the Pantanir page – one request for all of them.
 *
 * Kept current without excessive requests:
 *  - a slow poll (POLL_MS) only while the tab is visible;
 *  - returning to the tab (e.g. after fulfilling an order in the CMS tab)
 *    refetches if the value is older than STALE_MS;
 *  - `refresh()` for an explicit reload.
 *
 * The request carries the CMS session cookie. When the staff member is not
 * signed in to the CMS, or the CMS does not allow this origin, `count` stays
 * null and the UI shows the Orders button without a number.
 */
export const POLL_MS = 60_000;
const STALE_MS = 15_000;

export type OrderCountState = 'loading' | 'ok' | 'unavailable';
type Ctx = {
  count: number | null;
  state: OrderCountState;
  refresh: () => void;
};
const OrderCountContext = createContext<Ctx>({
  count: null,
  state: 'loading',
  refresh: () => undefined,
});

export function OrderCountProvider({ children }: { children: ReactNode }) {
  const [count, setCount] = useState<number | null>(null);
  const [state, setState] = useState<OrderCountState>('loading');
  const lastFetch = useRef(0);

  const refresh = useCallback(() => {
    lastFetch.current = Date.now();
    fetch(CMS_ORDER_SUMMARY_URL, {
      credentials: 'include',
      cache: 'no-store',
      headers: { accept: 'application/json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        const n = openCountFromSummary(body);
        setCount(n);
        setState(n === null ? 'unavailable' : 'ok');
      })
      .catch(() => {
        setCount(null);
        setState('unavailable');
      });
  }, []);

  useEffect(() => {
    refresh();
    const poll = setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastFetch.current > STALE_MS) refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [refresh]);

  const value = useMemo(() => ({ count, state, refresh }), [count, state, refresh]);
  return <OrderCountContext.Provider value={value}>{children}</OrderCountContext.Provider>;
}

export const useOpenOrderCount = () => useContext(OrderCountContext);

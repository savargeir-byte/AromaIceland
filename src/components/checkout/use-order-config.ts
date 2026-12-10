'use client';

import { useEffect, useState } from 'react';
import { fetchOrderConfig, type OrderConfig } from '@/lib/orders/client';

export type ConfigState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; config: OrderConfig };

let inflight: Promise<OrderConfig> | null = null;

/** Fetches the public order config once per page view, in the browser (no server rendering involved). */
export function useOrderConfig(): ConfigState {
  const [state, setState] = useState<ConfigState>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    inflight ??= fetchOrderConfig().finally(() => {
      setTimeout(() => (inflight = null), 30_000);
    });
    inflight.then(
      (config) => live && setState({ status: 'ready', config }),
      () => live && setState({ status: 'error' }),
    );
    return () => {
      live = false;
    };
  }, []);
  return state;
}

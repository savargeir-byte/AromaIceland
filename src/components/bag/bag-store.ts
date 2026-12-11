'use client';

import { useSyncExternalStore } from 'react';
import { STORAGE_KEY, addItem, parseBag, removeItem, setQty, type BagLine } from '@/lib/bag/bag';

/** Tiny external store over localStorage, synced across tabs. */

const EMPTY: BagLine[] = [];
let cache: BagLine[] | null = null;
const listeners = new Set<() => void>();

function read(): BagLine[] {
  if (cache) return cache;
  try {
    cache = parseBag(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    cache = [];
  }
  return cache;
}

function write(lines: BagLine[]) {
  cache = lines;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  } catch {
    /* storage full or disabled – bag still works for this page view */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

/** The bag as stored now (outside React's render, e.g. in an effect right after hydration). */
export const currentBag = (): BagLine[] => read();

export function useBag() {
  const lines = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    lines,
    add: (slug: string, qty = 1) => write(addItem(read(), slug, qty)),
    setQty: (slug: string, qty: number) => write(setQty(read(), slug, qty)),
    remove: (slug: string) => write(removeItem(read(), slug)),
    clear: () => write([]),
  };
}

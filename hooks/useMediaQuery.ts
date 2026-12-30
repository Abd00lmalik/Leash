'use client';

import { useSyncExternalStore } from 'react';

const queries = new Map<string, { mql: MediaQueryList; listeners: Set<() => void> }>();

function subscribe(key: string, callback: () => void) {
  let entry = queries.get(key);
  if (!entry) {
    const mql = window.matchMedia(key);
    entry = { mql, listeners: new Set() };
    entry.mql.addEventListener('change', callback);
    queries.set(key, entry);
  }
  entry.listeners.add(callback);
  return () => {
    entry?.listeners.delete(callback);
  };
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => subscribe(query, cb),
    () => (typeof window === 'undefined' ? false : window.matchMedia(query).matches),
    () => false,
  );
}

export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 767px)');
}

/** Coarse pointers (phones/tablets) get "Open in Wallet" instead of a QR modal. */
export function useCoarsePointer(): boolean {
  return useMediaQuery('(pointer: coarse)');
}

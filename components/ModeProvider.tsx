'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type LeashMode = 'sandbox' | 'live';

/** localStorage key: the persisted mode choice (a UI preference, never card data). */
const MODE_KEY = 'leash_mode';

export interface ModeContextValue {
  mode: LeashMode;
  setMode: (mode: LeashMode) => void;
  /** True when the server has a VIBED_LIVE_API_KEY configured. */
  liveAvailable: boolean;
  liveAvailableLoaded: boolean;
}

const ModeContext = createContext<ModeContextValue>({
  mode: 'sandbox',
  setMode: () => undefined,
  liveAvailable: false,
  liveAvailableLoaded: false,
});

/** Reads the current mode (Sandbox default) anywhere below ModeProvider. */
export function useMode(): ModeContextValue {
  return useContext(ModeContext);
}

/**
 * Sandbox / Live mode provider (a wallet's Testnet / Mainnet switcher).
 * - Persists the choice in localStorage (`leash_mode`).
 * - Asks GET /api/config/mode whether the server has a live key so the UI
 *   can gate Live Mode honestly.
 * - Every API call in hooks/useApi.ts attaches `X-Leash-Mode` from this
 *   context, so switching modes refetches cards/events for that mode.
 */
export function ModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<LeashMode>('sandbox');
  const [liveAvailable, setLiveAvailable] = useState(false);
  const [liveAvailableLoaded, setLiveAvailableLoaded] = useState(false);

  const setMode = useCallback((next: LeashMode) => {
    try {
      window.localStorage.setItem(MODE_KEY, next);
    } catch {
      // Private browsing: the choice simply does not persist.
    }
    setModeState(next);
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem(MODE_KEY);
    if (stored === 'live' || stored === 'sandbox') setModeState(stored);

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/config/mode', { cache: 'no-store' });
        const data = (await res.json()) as { liveAvailable?: boolean };
        if (cancelled) return;
        const available = data.liveAvailable === true;
        setLiveAvailable(available);
        // A stored Live choice is clamped back to Sandbox when no live key
        // exists, so the UI never sits in a mode the backend cannot serve.
        if (!available && window.localStorage.getItem(MODE_KEY) === 'live') {
          window.localStorage.setItem(MODE_KEY, 'sandbox');
          setModeState('sandbox');
        }
      } catch {
        // Network failure: stay in Sandbox (the safe default).
      } finally {
        if (!cancelled) setLiveAvailableLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo<ModeContextValue>(
    () => ({ mode, setMode, liveAvailable, liveAvailableLoaded }),
    [mode, setMode, liveAvailable, liveAvailableLoaded],
  );

  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
}

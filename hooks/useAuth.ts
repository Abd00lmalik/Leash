import { createContext, useContext } from 'react';

/**
 * Leash auth surface. One interface for the whole UI — `components/PrivyProvider`
 * wires it to Privy (email / Google / wallet login + automatic embedded Solana
 * wallet), to the opt-in dev-token flow, or to an "unconfigured" stub.
 */

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';
export type AuthProviderKind = 'privy' | 'dev' | 'none';

export interface AuthUserInfo {
  privyUserId: string | null;
  email: string | null;
  walletAddress: string | null;
}

export interface AuthContextValue {
  status: AuthStatus;
  provider: AuthProviderKind;
  /** True when NEXT_PUBLIC_PRIVY_APP_ID is a real app id. */
  privyConfigured: boolean;
  /** True when the server-side dev bypass can be used from this browser (DEV ONLY). */
  devModeAvailable: boolean;
  user: AuthUserInfo | null;
  /** Opens the Privy login modal (or starts the dev-token session). */
  login: () => void;
  logout: () => Promise<void>;
  /** The bearer token for `Authorization: Bearer …` to /api/**. */
  getAccessToken: () => Promise<string | null>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside <PrivyProvider>.');
  }
  return ctx;
}

export function truncateAddress(address: string, front = 6, back = 4): string {
  if (address.length <= front + back + 1) return address;
  return `${address.slice(0, front)}…${address.slice(-back)}`;
}

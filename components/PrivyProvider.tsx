'use client';

import { PrivyProvider as PrivyProviderInner, usePrivy, type PrivyClientConfig } from '@privy-io/react-auth';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { LEASH_MARK_SVG } from '@/components/LeashLogo';
import { pushToast } from '@/components/ui/Toast';
import { AuthContext, type AuthContextValue, type AuthUserInfo } from '@/hooks/useAuth';

/**
 * Root auth provider for Leash.
 *
 * Privy handles email, Google and wallet login and automatically creates an
 * embedded Solana wallet for users who log in without one. The Privy access
 * token (getAccessToken) is the `Authorization: Bearer` credential every
 * /api/** call uses (verified server-side by lib/auth.ts).
 *
 * When NEXT_PUBLIC_PRIVY_APP_ID is not configured (placeholder), the provider
 * falls back to the opt-in dev-token flow so the UI can be exercised locally
 * (DEV ONLY, the server must also allow it via LEASH_DEV_AUTH_*).
 */

const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID ?? '';
const devToken = process.env.NEXT_PUBLIC_LEASH_DEV_AUTH_TOKEN ?? '';
const devUserId = process.env.NEXT_PUBLIC_LEASH_DEV_AUTH_USER_ID ?? 'did:privy:dev-local-test';

const privyConfigured = appId.length > 0 && !appId.startsWith('your_');
const devModeAvailable = !privyConfigured && devToken.length > 0;
const DEV_SESSION_KEY = 'leash.dev-session';

const privyConfig: PrivyClientConfig = {
  appearance: {
    theme: 'dark',
    accentColor: '#10B981',
    // Privy validates the element type: it must be a string or a plain
    // svg/img element, so pass the raw mark (a component element would warn
    // and render nothing).
    logo: LEASH_MARK_SVG,
    landingHeader: 'Welcome to Leash',
    loginMessage: 'Sign in to open your Firewall Console.',
    showWalletLoginFirst: false,
  },
  loginMethods: ['email', 'google', 'wallet'],
  // Vibed is a USDC-on-Solana product: give every user without a wallet an
  // embedded Solana wallet automatically on login.
  embeddedWallets: {
    solana: { createOnLogin: 'users-without-wallets' },
    ethereum: { createOnLogin: 'off' },
    showWalletUIs: false,
  },
};

function toUserInfo(user: { id?: string; email?: { address?: string } | null; wallet?: { address?: string } | null } | null): AuthUserInfo | null {
  if (!user) return null;
  return {
    privyUserId: user.id ?? null,
    email: user.email?.address ?? null,
    walletAddress: user.wallet?.address ?? null,
  };
}

/** Maps Privy's state into Leash's auth context. Must live inside PrivyProvider. */
function PrivyBridge({ children }: { children: ReactNode }) {
  const { ready, authenticated, user, login, logout, getAccessToken } = usePrivy();

  const value = useMemo<AuthContextValue>(
    () => ({
      status: !ready ? 'loading' : authenticated ? 'authenticated' : 'unauthenticated',
      provider: 'privy',
      privyConfigured: true,
      devModeAvailable: false,
      user: toUserInfo(user),
      login: () => {
        login();
      },
      logout: async () => {
        await logout();
      },
      getAccessToken: async () => (await getAccessToken()) ?? null,
    }),
    [ready, authenticated, user, login, logout, getAccessToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** DEV ONLY: uses the server-side LEASH_DEV_AUTH_* bypass as a stand-in for Privy. */
function DevAuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState(false);

  useEffect(() => {
    setSession(window.sessionStorage.getItem(DEV_SESSION_KEY) === '1');
    setReady(true);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status: !ready ? 'loading' : session ? 'authenticated' : 'unauthenticated',
      provider: 'dev',
      privyConfigured: false,
      devModeAvailable: true,
      user: session ? { privyUserId: devUserId, email: null, walletAddress: null } : null,
      login: () => {
        window.sessionStorage.setItem(DEV_SESSION_KEY, '1');
        setSession(true);
        pushToast({ title: 'Dev session started', message: 'Privy is not configured; you are using the local dev bypass.', variant: 'warning' });
      },
      logout: async () => {
        window.sessionStorage.removeItem(DEV_SESSION_KEY);
        setSession(false);
      },
      getAccessToken: async () => (session ? devToken : null),
    }),
    [ready, session],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Privy is not configured and no dev token: everything stays signed out with a clear message. */
function UnconfiguredAuthProvider({ children }: { children: ReactNode }) {
  const value = useMemo<AuthContextValue>(
    () => ({
      status: 'unauthenticated',
      provider: 'none',
      privyConfigured: false,
      devModeAvailable: false,
      user: null,
      login: () => {
        pushToast({
          title: 'Privy is not configured',
          message: 'Set NEXT_PUBLIC_PRIVY_APP_ID (and PRIVY_APP_SECRET on the server) to enable sign-in.',
          variant: 'error',
          duration: 8000,
        });
      },
      logout: async () => {},
      getAccessToken: async () => null,
    }),
    [],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function PrivyProvider({ children }: { children: ReactNode }) {
  if (privyConfigured) {
    return (
      <PrivyProviderInner appId={appId} config={privyConfig}>
        <PrivyBridge>{children}</PrivyBridge>
      </PrivyProviderInner>
    );
  }
  if (devModeAvailable) {
    return <DevAuthProvider>{children}</DevAuthProvider>;
  }
  return <UnconfiguredAuthProvider>{children}</UnconfiguredAuthProvider>;
}

export const authEnvironment = {
  privyConfigured,
  devModeAvailable,
};

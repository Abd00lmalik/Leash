'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import { ConnectAgentDrawer } from '@/components/dashboard/ConnectAgentDrawer';
import { CreateCardModal } from '@/components/dashboard/CreateCardModal';
import { PaymentCheckoutModal } from '@/components/dashboard/PaymentCheckoutModal';
import { BottomNav, DesktopNav, MobileHeader } from '@/components/nav/Navigation';
import { Splash } from '@/components/ui/Loading';
import { useAuth } from '@/hooks/useAuth';
import { broadcastLeashRefresh } from '@/hooks/useApi';
import type { PaymentCheckout } from '@/lib/types';

/** Cross-page actions surfaced by the shell (nav lives here, pages consume). */
export interface ConsoleActions {
  openCreate: () => void;
  openConnect: () => void;
}

const ConsoleActionsContext = createContext<ConsoleActions | null>(null);

export function useConsoleActions(): ConsoleActions {
  const ctx = useContext(ConsoleActionsContext);
  if (!ctx) {
    // Context only flows downward and the provider lives INSIDE ConsoleShell,
    // so only a component rendered through <ConsoleShell> children can see
    // it. The old silent no-op default made any outside consumer (the page
    // component that renders the shell) hand dead () => undefined handlers
    // to buttons with no error anywhere. Fail loudly instead.
    throw new Error('useConsoleActions() must be called from a component rendered inside <ConsoleShell> children, never from the component that renders the shell.');
  }
  return ctx;
}

/**
 * Persistent console shell for the three console pages (/dashboard, /sandbox,
 * /activity): glass top bar with route links, mode toggle, connect-agent
 * drawer, card creation modal and the mobile bottom route bar. Pages render
 * their own focused content inside it.
 */
export function ConsoleShell({ children }: { children: ReactNode }) {
  const { status, user, logout } = useAuth();
  const router = useRouter();

  const [createOpen, setCreateOpen] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [liveCheckout, setLiveCheckout] = useState<PaymentCheckout | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/');
  }, [status, router]);

  if (status !== 'authenticated') return <Splash />;

  const actions: ConsoleActions = {
    openCreate: () => setCreateOpen(true),
    openConnect: () => setConnectOpen(true),
  };

  return (
    <ConsoleActionsContext.Provider value={actions}>
      <DesktopNav user={user} onLogout={() => void logout()} onCreateCard={actions.openCreate} onConnect={actions.openConnect} />
      <MobileHeader user={user} onLogout={() => void logout()} onConnect={actions.openConnect} />
      <BottomNav onCreateCard={actions.openCreate} />

      {children}

      <CreateCardModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => {
          setCreateOpen(false);
          router.push('/dashboard');
        }}
        onLivePayment={(checkout) => {
          setCreateOpen(false);
          setLiveCheckout(checkout);
        }}
      />
      <ConnectAgentDrawer open={connectOpen} onClose={() => setConnectOpen(false)} />
      <PaymentCheckoutModal
        open={liveCheckout != null}
        onClose={() => setLiveCheckout(null)}
        checkout={liveCheckout}
        onCompleted={() => {
          // The card lands via the payment.completed webhook; nudge every
          // console page to re-query so the deck updates immediately.
          broadcastLeashRefresh();
        }}
      />
    </ConsoleActionsContext.Provider>
  );
}

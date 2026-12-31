'use client';

import { motion } from 'framer-motion';
import { ShieldAlert } from 'lucide-react';
import { useState } from 'react';

import { useMode, type LeashMode } from '@/components/ModeProvider';
import { GradientButton } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Overlays';
import { pushToast } from '@/components/ui/Toast';

/** sessionStorage flag: the Live warning is confirmed once per session. */
const LIVE_CONFIRMED_KEY = 'leash.live-confirmed';

function ModeOption({
  mode,
  active,
  disabled,
  onClick,
  children,
}: {
  mode: LeashMode;
  active: boolean;
  disabled?: boolean;
  onClick: (mode: LeashMode) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={() => onClick(mode)}
      className={`relative rounded-full px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] transition sm:px-3 sm:py-1.5 ${
        active ? 'text-obsidian-950' : disabled ? 'cursor-not-allowed text-fog-600' : 'text-fog-400 hover:text-fog-100'
      }`}
    >
      {active ? (
        <motion.span
          layoutId="leash-mode-indicator"
          transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          className={
            mode === 'live'
              ? 'absolute inset-0 rounded-full bg-gradient-to-r from-amber-400 to-rose-500 shadow-[0_0_16px_rgba(245,158,11,0.45)]'
              : 'absolute inset-0 rounded-full bg-gradient-to-r from-mint-500 to-cyan-500 shadow-[0_0_16px_rgba(16,185,129,0.45)]'
          }
        />
      ) : null}
      <span className="relative">{children}</span>
    </button>
  );
}

/**
 * Sandbox / Live switcher (Testnet / Mainnet style) for the nav bars.
 * - SANDBOX: emerald/cyan indicator; the safe default.
 * - LIVE: amber/rose indicator; gated by a first-switch warning modal and by
 *   whether the server actually has a live key.
 */
export function ModeToggle() {
  const { mode, setMode, liveAvailable, liveAvailableLoaded } = useMode();
  const [confirmOpen, setConfirmOpen] = useState(false);

  function requestMode(next: LeashMode) {
    if (next === mode) return;
    if (next === 'sandbox') {
      setMode('sandbox');
      pushToast({
        title: 'Sandbox Mode',
        message: 'Fake cards and a fake $1,000 balance. Nothing here spends real money.',
        variant: 'success',
      });
      return;
    }
    // Live: gate on the server's key.
    if (liveAvailableLoaded && !liveAvailable) {
      pushToast({
        title: 'Live key not connected yet',
        message: 'Switch to Live once VIBED_LIVE_API_KEY is added in Vercel.',
        variant: 'warning',
        duration: 7000,
      });
      return;
    }
    let confirmed = false;
    try {
      confirmed = window.sessionStorage.getItem(LIVE_CONFIRMED_KEY) === '1';
    } catch {
      confirmed = false;
    }
    if (confirmed) {
      setMode('live');
      pushToast({
        title: 'Live Mode',
        message: 'New virtual cards and top-ups use real USDC funds. Sandbox cards are hidden.',
        variant: 'warning',
      });
      return;
    }
    setConfirmOpen(true);
  }

  function confirmLive() {
    try {
      window.sessionStorage.setItem(LIVE_CONFIRMED_KEY, '1');
    } catch {
      // Non-fatal: the modal just reappears next session.
    }
    setConfirmOpen(false);
    setMode('live');
    pushToast({
      title: 'Live Mode',
      message: 'New virtual cards and top-ups use real USDC funds. Sandbox cards are hidden.',
      variant: 'warning',
    });
  }

  const liveDisabled = liveAvailableLoaded && !liveAvailable;

  return (
    <>
      <div
        role="radiogroup"
        aria-label="Network mode"
        title={liveDisabled ? 'Live key not connected yet. Add VIBED_LIVE_API_KEY in Vercel.' : undefined}
        className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-obsidian-950/70 p-1 backdrop-blur-md"
      >
        <ModeOption mode="sandbox" active={mode === 'sandbox'} onClick={requestMode}>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-br from-mint-400 to-cyan-400 shadow-[0_0_6px_rgba(16,185,129,0.8)]" />
            Sandbox
          </span>
        </ModeOption>
        <ModeOption mode="live" active={mode === 'live'} disabled={liveDisabled} onClick={requestMode}>
          <span className="inline-flex items-center gap-1.5">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                liveDisabled
                  ? 'bg-white/20'
                  : 'bg-gradient-to-br from-amber-400 to-rose-500 shadow-[0_0_6px_rgba(245,158,11,0.8)]'
              }`}
            />
            Live
          </span>
        </ModeOption>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        icon={<ShieldAlert className="h-5 w-5" />}
        title="Switch to Live Mode?"
        description="You are switching to Live Mode. New virtual cards and top-ups use real USDC funds. Sandbox test cards are hidden while in Live Mode."
        size="sm"
      >
        <div className="space-y-4">
          <ul className="space-y-2 text-sm text-fog-300">
            <li className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br from-amber-400 to-rose-500" />
              Real money: every top-up charges your live Vibed API balance in USDC.
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br from-amber-400 to-rose-500" />
              Sandbox test cards and their activity stay hidden until you switch back.
            </li>
            <li className="flex gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gradient-to-br from-amber-400 to-rose-500" />
              The deterministic firewall and every security check stay exactly the same.
            </li>
          </ul>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <GradientButton variant="glass" onClick={() => setConfirmOpen(false)}>
              Stay in Sandbox
            </GradientButton>
            <GradientButton variant="amber" onClick={confirmLive}>
              Switch to Live
            </GradientButton>
          </div>
        </div>
      </Modal>
    </>
  );
}

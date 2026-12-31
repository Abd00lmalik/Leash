'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { ShieldAlert } from 'lucide-react';
import { useEffect, useState } from 'react';

import { CardFaceFront } from '@/components/cards/CardFace';
import { HERO_CARD } from '@/components/landing/heroCard';

/**
 * Pure CSS-3D hero: floating virtual card with rotating firewall rings.
 * Serves as the WebGL fallback, the low-power variant and the loading state.
 * Clicking anywhere fires a simulated "ATTACK BLOCKED" shockwave (pure CSS).
 */
export function HeroFallback3D({ className = '', onAttack }: { className?: string; onAttack?: () => void }) {
  const [shockAt, setShockAt] = useState<number | null>(null);

  useEffect(() => {
    if (shockAt == null) return;
    const timer = window.setTimeout(() => setShockAt(null), 1100);
    return () => window.clearTimeout(timer);
  }, [shockAt]);

  function fire() {
    setShockAt(Date.now());
    onAttack?.();
  }

  return (
    <div
      className={`hero-fallback ${className}`}
      onClick={fire}
      role={onAttack ? 'button' : undefined}
      aria-label={onAttack ? 'Fire a simulated attack at the virtual card' : undefined}
    >
      <div className="hero-fallback-scene">
        <div className="hero-ring hero-ring-3" />
        <div className="hero-ring hero-ring-2" />
        <div className="hero-ring hero-ring-1" />
        <div className="hero-fallback-card">
          <CardFaceFront card={HERO_CARD} showSandbox />
        </div>
        <div className="hero-glow" />
        {shockAt != null ? <div key={shockAt} className="shock-ring" /> : null}
      </div>
      <AnimatePresence>
        {shockAt != null ? (
          <motion.div
            key={`badge-${shockAt}`}
            initial={{ opacity: 0, y: 8, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="attack-badge pointer-events-none absolute inset-x-0 top-1/2 z-10 flex justify-center"
          >
            <span className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/50 bg-gradient-to-br from-rose-500/25 to-red-600/15 px-4 py-2 font-display text-sm font-bold uppercase tracking-[0.14em] text-rose-100 shadow-[0_0_36px_rgba(244,63,94,0.45)] backdrop-blur-sm">
              <ShieldAlert className="h-4 w-4" /> Attack blocked
            </span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

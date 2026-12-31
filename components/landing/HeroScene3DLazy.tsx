'use client';

import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { ShieldAlert } from 'lucide-react';
import { Component, useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';

import { HeroFallback3D } from '@/components/landing/HeroFallback3D';
import { useIsMobile } from '@/hooks/useMediaQuery';

/** Probes for a WebGL context. With `requireGpu`, software renderers (SwiftShader) are rejected. */
function detectWebGL(requireGpu: boolean): boolean {
  try {
    const canvas = document.createElement('canvas');
    const attributes = { failIfMajorPerformanceCaveat: requireGpu } as WebGLContextAttributes;
    const gl = canvas.getContext('webgl2', attributes) ?? canvas.getContext('webgl', attributes);
    if (!gl) return false;
    // Release the probe context immediately.
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function decideMode(): 'webgl' | 'fallback' {
  const params = new URLSearchParams(window.location.search);
  const override = params.get('force3d');
  const gpuBacked = detectWebGL(true);
  if (override === '0') return 'fallback';
  if (override === '1') return gpuBacked || detectWebGL(false) ? 'webgl' : 'fallback';
  // Graceful degradation: no GPU-backed WebGL, very little RAM, or reduced motion, CSS-3D hero.
  const nav = navigator as Navigator & { deviceMemory?: number };
  const lowMemory = (nav.deviceMemory ?? 8) <= 2;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return gpuBacked && !lowMemory && !reduceMotion ? 'webgl' : 'fallback';
}

/**
 * Landing hero with graceful degradation:
 *  - `next/dynamic` with `ssr: false` keeps Three.js out of the server render
 *    and loads it only in the browser.
 *  - WebGL / low-power / reduced-motion detection falls back to the CSS-3D hero
 *    (`?force3d=1` or `?force3d=0` overrides the decision for debugging).
 *  - An error boundary catches runtime WebGL failures (context lost, driver).
 *  - Clicking the hero fires a simulated attack: the WebGL scene plays a 3D
 *    shockwave (the CSS fallback plays a ring pulse) and an "ATTACK BLOCKED"
 *    badge flashes over the canvas.
 */
const HeroScene3D = dynamic(() => import('@/components/landing/HeroScene3D'), {
  ssr: false,
  loading: () => <HeroFallback3D />,
});

class SceneErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children;
  }
}

export function HeroScene3DLazy({ className = '' }: { className?: string }) {
  const pointer = useRef({ x: 0, y: 0 });
  // Timestamp of the last simulated attack: the WebGL scene reads it in
  // useFrame to drive the shockwave, without re-rendering React.
  const impulse = useRef(0);
  const [mode, setMode] = useState<'pending' | 'webgl' | 'fallback'>('pending');
  const [attackAt, setAttackAt] = useState<number | null>(null);
  const mobile = useIsMobile();
  const reduceMotion = useRef(false);

  useEffect(() => {
    reduceMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setMode(decideMode());
  }, []);

  useEffect(() => {
    if (attackAt == null) return;
    const timer = window.setTimeout(() => setAttackAt(null), 1150);
    return () => window.clearTimeout(timer);
  }, [attackAt]);

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (reduceMotion.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointer.current = {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((e.clientY - rect.top) / rect.height) * 2 - 1),
    };
  }

  function fireAttack() {
    if (attackAt != null) return;
    impulse.current = performance.now();
    setAttackAt(Date.now());
  }

  return (
    <div
      className={`relative cursor-pointer select-none ${className}`}
      onClick={fireAttack}
      onPointerMove={onPointerMove}
      onPointerLeave={() => {
        pointer.current = { x: 0, y: 0 };
      }}
      aria-label="Fire a simulated attack at the virtual card"
    >
      {mode === 'webgl' ? (
        <SceneErrorBoundary fallback={<HeroFallback3D className="h-full w-full" onAttack={fireAttack} />}>
          <HeroScene3D pointer={pointer} impulse={impulse} dprMax={mobile ? 1.4 : 1.8} />
        </SceneErrorBoundary>
      ) : (
        <HeroFallback3D className="h-full w-full" onAttack={fireAttack} />
      )}

      {mode !== 'pending' ? (
        <p className="pointer-events-none absolute inset-x-0 top-3 z-10 text-center font-mono text-[10px] uppercase tracking-[0.2em] text-fog-600">
          Click the card to fire an attack
        </p>
      ) : null}

      <AnimatePresence>
        {attackAt != null ? (
          <motion.div
            key={attackAt}
            initial={{ opacity: 0, y: 10, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
            className="attack-badge pointer-events-none absolute inset-x-0 top-1/2 z-10 flex justify-center"
          >
            <span className="inline-flex items-center gap-2 rounded-2xl border border-rose-500/50 bg-gradient-to-br from-rose-500/25 to-red-600/15 px-5 py-2.5 font-display text-base font-bold uppercase tracking-[0.14em] text-rose-100 shadow-[0_0_40px_rgba(244,63,94,0.5)] backdrop-blur-md">
              <ShieldAlert className="h-5 w-5" /> Attack blocked
            </span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

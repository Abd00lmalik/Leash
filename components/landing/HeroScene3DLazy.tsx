'use client';

import dynamic from 'next/dynamic';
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
  // Graceful degradation: no GPU-backed WebGL, very little RAM, or reduced motion \u2192 CSS-3D hero.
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
  const [mode, setMode] = useState<'pending' | 'webgl' | 'fallback'>('pending');
  const mobile = useIsMobile();
  const reduceMotion = useRef(false);

  useEffect(() => {
    reduceMotion.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setMode(decideMode());
  }, []);

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (reduceMotion.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pointer.current = {
      x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((e.clientY - rect.top) / rect.height) * 2 - 1),
    };
  }

  return (
    <div
      className={`relative ${className}`}
      onPointerMove={onPointerMove}
      onPointerLeave={() => {
        pointer.current = { x: 0, y: 0 };
      }}
    >
      {mode === 'webgl' ? (
        <SceneErrorBoundary fallback={<HeroFallback3D className="h-full w-full" />}>
          <HeroScene3D pointer={pointer} dprMax={mobile ? 1.4 : 1.8} />
        </SceneErrorBoundary>
      ) : (
        <HeroFallback3D className="h-full w-full" />
      )}
    </div>
  );
}

'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

/** Cheap WebGL probe (software renderers rejected). */
function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const attributes = { failIfMajorPerformanceCaveat: true } as WebGLContextAttributes;
    const gl = canvas.getContext('webgl2', attributes) ?? canvas.getContext('webgl', attributes);
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

const ConsoleAmbient3D = dynamic(() => import('@/components/dashboard/ConsoleAmbient3D'), {
  ssr: false,
  loading: () => <div className="console-ambient-fallback" />,
});

/**
 * Ambient WebGL backdrop for the Firewall Console (behind the card deck).
 * Falls back to a pure CSS aurora gradient when there is no GPU-backed WebGL,
 * RAM is very low, or the user prefers reduced motion.
 */
export function ConsoleAmbientLazy() {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('force3d') === '0') return;
    const nav = navigator as Navigator & { deviceMemory?: number };
    const lowMemory = (nav.deviceMemory ?? 8) <= 2;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setEnabled(detectWebGL() && !lowMemory && !reduceMotion);
  }, []);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {enabled ? (
        <ConsoleAmbient3D />
      ) : (
        <div className="console-ambient-fallback" />
      )}
    </div>
  );
}

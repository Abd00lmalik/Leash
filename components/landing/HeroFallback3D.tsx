'use client';

import { CardFaceFront } from '@/components/cards/CardFace';
import { HERO_CARD } from '@/components/landing/heroCard';

/**
 * Pure CSS-3D hero: floating virtual card with rotating firewall rings.
 * Serves as the WebGL fallback, the low-power variant and the loading state.
 */
export function HeroFallback3D({ className = '' }: { className?: string }) {
  return (
    <div className={`hero-fallback ${className}`} aria-hidden>
      <div className="hero-fallback-scene">
        <div className="hero-ring hero-ring-3" />
        <div className="hero-ring hero-ring-2" />
        <div className="hero-ring hero-ring-1" />
        <div className="hero-fallback-card">
          <CardFaceFront card={HERO_CARD} showSandbox />
        </div>
        <div className="hero-glow" />
      </div>
    </div>
  );
}

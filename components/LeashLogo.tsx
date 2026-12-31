'use client';

import { useId } from 'react';

/**
 * Leash brand mark: an interlocking chain inside a shield, "on a leash", with
 * the Emerald→Cyan gradient stroke, paired with the Space Grotesk wordmark.
 */
export function LeashMark({ size = 28, className = '', title = 'Leash' }: { size?: number; className?: string; title?: string }) {
  const id = useId();
  return (
    <svg
      width={size}
      height={size * 1.125}
      viewBox="0 0 32 36"
      fill="none"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={`${id}-mint`} x1="0" y1="0" x2="32" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#10B981" />
          <stop offset="1" stopColor="#06B6D4" />
        </linearGradient>
        <linearGradient id={`${id}-shield`} x1="16" y1="2" x2="16" y2="34.5" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="rgba(230,237,243,0.75)" />
          <stop offset="1" stopColor="rgba(148,163,184,0.28)" />
        </linearGradient>
        <radialGradient id={`${id}-fill`} cx="0.3" cy="0.2" r="1">
          <stop offset="0" stopColor="rgba(16,185,129,0.18)" />
          <stop offset="1" stopColor="rgba(6,182,212,0.04)" />
        </radialGradient>
      </defs>
      {/* Shield */}
      <path
        d="M16 2 29 7v10.5c0 8.1-5.4 14.1-13 17-7.6-2.9-13-8.9-13-17V7L16 2Z"
        fill={`url(#${id}-fill)`}
        stroke={`url(#${id}-shield)`}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {/* Interlocking chain links */}
      <g stroke={`url(#${id}-mint)`} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <rect x="6.75" y="8.9" width="12.5" height="7.2" rx="3.6" transform="rotate(45 13 12.5)" />
        <rect x="13.05" y="15.2" width="12.5" height="7.2" rx="3.6" transform="rotate(45 19.3 18.8)" />
      </g>
      {/* Specular glint */}
      <path d="M7.5 9.5 12.5 7.6" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Plain <svg> element (not a component) for consumers that validate the
 * element type itself, e.g. Privy's `config.appearance.logo`, which warns
 * for anything that is not a string / svg / img element.
 */
export const LEASH_MARK_SVG = (
  <svg width="40" height="45" viewBox="0 0 32 36" fill="none" role="img" aria-label="Leash">
    <defs>
      <linearGradient id="leash-privy-mint" x1="0" y1="0" x2="32" y2="36" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#10B981" />
        <stop offset="1" stopColor="#06B6D4" />
      </linearGradient>
      <linearGradient id="leash-privy-shield" x1="16" y1="2" x2="16" y2="34.5" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="rgba(230,237,243,0.75)" />
        <stop offset="1" stopColor="rgba(148,163,184,0.28)" />
      </linearGradient>
      <radialGradient id="leash-privy-fill" cx="0.3" cy="0.2" r="1">
        <stop offset="0" stopColor="rgba(16,185,129,0.18)" />
        <stop offset="1" stopColor="rgba(6,182,212,0.04)" />
      </radialGradient>
    </defs>
    <path
      d="M16 2 29 7v10.5c0 8.1-5.4 14.1-13 17-7.6-2.9-13-8.9-13-17V7L16 2Z"
      fill="url(#leash-privy-fill)"
      stroke="url(#leash-privy-shield)"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <g stroke="url(#leash-privy-mint)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <rect x="6.75" y="8.9" width="12.5" height="7.2" rx="3.6" transform="rotate(45 13 12.5)" />
      <rect x="13.05" y="15.2" width="12.5" height="7.2" rx="3.6" transform="rotate(45 19.3 18.8)" />
    </g>
    <path d="M7.5 9.5 12.5 7.6" stroke="rgba(255,255,255,0.55)" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

export function LeashWordmark({ className = '' }: { className?: string }) {
  return (
    <span className={`font-display font-bold tracking-[-0.025em] text-fog-100 ${className}`}>Leash</span>
  );
}

export function LeashLogo({ size = 28, withSandbox = false, className = '' }: { size?: number; withSandbox?: boolean; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LeashMark size={size} />
      <LeashWordmark className="text-[22px] leading-none" />
      {withSandbox ? (
        <span className="badge-pending ml-0.5 hidden font-mono text-[10px] font-semibold uppercase tracking-[0.14em] sm:inline-flex">
          Sandbox
        </span>
      ) : null}
    </span>
  );
}

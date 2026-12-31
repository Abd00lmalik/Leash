'use client';

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { EyeOff, Nfc } from 'lucide-react';
import { useMemo, type PointerEvent } from 'react';

import { LeashMark } from '@/components/LeashLogo';
import { SandboxPill } from '@/components/ui/Pill';
import { CopyButton } from '@/components/ui/CopyButton';
import { maskPan } from '@/lib/format';
import type { RevealDetails, VirtualCard } from '@/lib/types';

export const CARD_ASPECT = 1.586;

export function cardDisplayName(card: VirtualCard | null): string {
  const label = card?.label?.trim();
  return label && label.length > 0 ? label : 'Virtual card';
}

function Chip({ small = false }: { small?: boolean }) {
  return (
    <div
      className="relative overflow-hidden rounded-[5px] border border-amber-200/40"
      style={{
        width: small ? 30 : 38,
        height: small ? 22 : 28,
        background: 'linear-gradient(135deg,#f6e7a5 0%,#d6b35a 45%,#b98a2f 70%,#e8d58f 100%)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.5), 0 2px 6px rgba(0,0,0,0.45)',
      }}
    >
      <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-amber-900/50" />
      <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-amber-900/40" />
      <div className="absolute left-0 top-0 h-1/3 w-1/3 rounded-br-md bg-white/40" />
    </div>
  );
}

/** Front face: brand, EMV-style chip, contactless mark, masked PAN, policy, balance. */
export function CardFaceFront({ card, showSandbox = false, dimmed = false }: { card: VirtualCard; showSandbox?: boolean; dimmed?: boolean }) {
  const name = cardDisplayName(card);
  return (
    <div className="card-face card-front">
      <div className="card-sheen" />
      <div className="card-guilloche" />
      <div className="relative flex h-full w-full flex-col justify-between p-[6.5%]">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <LeashMark size={26} title="" />
            <span className="truncate font-display text-[clamp(11px,4.6cqw,15px)] font-semibold tracking-[-0.02em] text-fog-100">{name}</span>
          </div>
          {showSandbox ? <SandboxPill /> : null}
        </div>
        <div className="flex items-center gap-3">
          <Chip />
          <Nfc className="h-5 w-5 rotate-90 text-fog-400/80" aria-hidden />
        </div>
        <div>
          <p className="font-mono text-[clamp(12px,4.8cqw,17px)] font-medium tabular-nums tracking-[0.1em] text-fog-100">{maskPan(card.last4)}</p>
          <div className="mt-[5%] flex items-end justify-between gap-2">
            <div className="min-w-0">
              {card.activation_pending ? (
                <span className="status-pending">Switching on…</span>
              ) : card.status === 'frozen' ? (
                <span className="status-frozen">Frozen</span>
              ) : (
                <p className="truncate text-[clamp(8px,3cqw,11px)] uppercase tracking-[0.14em] text-fog-400">
                  {card.allowed_merchant ? `Only ${card.allowed_merchant}` : 'Any merchant'}
                </p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="font-mono text-[clamp(13px,5cqw,18px)] font-semibold tabular-nums text-fog-100">
                ${Number(card.balance_usd ?? 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[clamp(7px,2.4cqw,9px)] uppercase tracking-[0.16em] text-fog-500">Balance</p>
            </div>
          </div>
        </div>
      </div>
      {dimmed ? <div className="absolute inset-0 rounded-[inherit] bg-obsidian-950/35" /> : null}
    </div>
  );
}

/** Back face: revealed PAN / CVV / expiry with copy buttons and a Hide toggle. */
export function CardFaceBack({
  reveal,
  loading,
  onHide,
  cardId,
}: {
  reveal: RevealDetails | null;
  loading: boolean;
  onHide?: () => void;
  cardId: string;
}) {
  return (
    <div className="card-face card-back">
      <div className="card-sheen" />
      <div className="card-guilloche" />
      <div className="card-magstripe" />
      <div className="relative flex h-full w-full flex-col justify-between p-[6.5%] pt-[14%]">
        <div className="flex items-center justify-between">
          <span className="text-[clamp(8px,3cqw,10px)] font-semibold uppercase tracking-[0.16em] text-mint-300">Card details · never stored</span>
          <span className="font-mono text-[clamp(8px,3cqw,10px)] text-fog-400">{cardId.slice(0, 8)}</span>
        </div>
        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <span className="spinner" />
          </div>
        ) : reveal?.number ? (
          <div className="space-y-[4%]">
            <div>
              <p className="text-[clamp(8px,3cqw,10px)] uppercase tracking-[0.16em] text-fog-400">Card number</p>
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-mono text-[clamp(12px,4.6cqw,17px)] font-semibold tabular-nums tracking-[0.1em] text-fog-100">
                  {reveal.number.replace(/(.{4})/g, '$1 ').trim()}
                </p>
                <CopyButton value={reveal.number} label="PAN" />
              </div>
            </div>
            <div className="flex gap-[10%]">
              <div>
                <p className="text-[clamp(8px,3cqw,10px)] uppercase tracking-[0.16em] text-fog-400">Expiry</p>
                <p className="font-mono text-[clamp(12px,4.4cqw,15px)] tabular-nums text-fog-100">{reveal.expiry ?? 'N/A'}</p>
              </div>
              <div>
                <p className="text-[clamp(8px,3cqw,10px)] uppercase tracking-[0.16em] text-fog-400">CVV</p>
                <div className="flex items-center gap-2">
                  <p className="font-mono text-[clamp(12px,4.4cqw,15px)] tabular-nums text-fog-100">{reveal.cvv ?? 'N/A'}</p>
                  <CopyButton value={reveal.cvv} label="CVV" mono />
                </div>
              </div>
            </div>
            {reveal.billing_address ? (
              <p className="truncate text-[clamp(9px,3.2cqw,11px)] text-fog-300">
                Billing: <span className="text-fog-100">{reveal.billing_address}</span>
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center">
            <p className="max-w-[90%] text-center text-[clamp(10px,3.4cqw,12px)] leading-relaxed text-fog-300">
              {reveal?.details_url
                ? 'Vibed shows these details on its own secure page; use the “Open secure details” button.'
                : 'Details unavailable right now. Hide and try again.'}
            </p>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <span className="text-[clamp(7px,2.6cqw,9px)] text-fog-500">Powered by Vibed · Apple Pay & Google Pay ready</span>
          {onHide ? (
            <button type="button" onClick={onHide} className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1 text-[clamp(9px,3cqw,11px)] font-semibold text-fog-100 transition hover:border-mint-500/40 hover:text-mint-200">
              <EyeOff className="h-3 w-3" /> Hide
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Tilt + holographic glare + Y-axis flip. The outer layer follows the pointer
 * (3D perspective tilt); the inner layers flip 180° for the reveal. Revealed
 * details live only in props/state, never in localStorage.
 */
export function InteractiveCard({
  card,
  flipped = false,
  onFlippedChange,
  reveal,
  revealLoading = false,
  interactive = true,
  dimmed = false,
}: {
  card: VirtualCard;
  flipped?: boolean;
  onFlippedChange?: (flipped: boolean) => void;
  reveal?: RevealDetails | null;
  revealLoading?: boolean;
  interactive?: boolean;
  dimmed?: boolean;
}) {
  const reduce = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const gx = useMotionValue(50);
  const gy = useMotionValue(35);
  const strength = useMotionValue(0);
  const spring = { stiffness: 260, damping: 24, mass: 0.6 };
  const rotateX = useSpring(rx, spring);
  const rotateYTilt = useSpring(ry, spring);
  const glareX = useSpring(gx, spring);
  const glareY = useSpring(gy, spring);
  const glareStrength = useSpring(strength, spring);

  const rotateY = useTransform(rotateYTilt, (y) => (flipped ? 180 : 0) + y);
  const glareBackground = useTransform(
    [glareX, glareY, glareStrength],
    ([x, y, s]: number[]) =>
      `radial-gradient(circle at ${x}% ${y}%, rgba(255,255,255,${0.2 * s}) 0%, rgba(16,185,129,${0.18 * s}) 22%, rgba(99,102,241,${0.12 * s}) 38%, transparent 60%)`,
  );
  const glareOpacity = useTransform(glareStrength, (s) => (reduce ? 0 : s));

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!interactive || flipped || reduce) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rx.set((0.5 - py) * 14);
    ry.set((px - 0.5) * 18);
    gx.set(px * 100);
    gy.set(py * 100);
    strength.set(1);
  }
  function onPointerLeave() {
    rx.set(0);
    ry.set(0);
    gx.set(50);
    gy.set(35);
    strength.set(0);
  }

  return (
    <motion.div
      style={{ rotateX, rotateY, transformStyle: 'preserve-3d', perspective: 1200 }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative h-full w-full"
    >
      <div className="card-3d" style={{ transformStyle: 'preserve-3d' }}>
        <div className="card-layer card-layer-front">
          <CardFaceFront card={card} showSandbox={/^pp_test_/.test(card.vibed_card_id)} dimmed={dimmed} />
        </div>
        <div className="card-layer card-layer-back">
          <CardFaceBack reveal={reveal ?? null} loading={revealLoading} onHide={() => onFlippedChange?.(false)} cardId={card.id} />
        </div>
      </div>
      <motion.div aria-hidden className="card-glare-top" style={{ background: glareBackground, opacity: glareOpacity }} />
    </motion.div>
  );
}

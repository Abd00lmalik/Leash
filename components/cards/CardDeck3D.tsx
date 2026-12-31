'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight, CreditCard, Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, type TouchEvent } from 'react';

import { CARD_ASPECT, CardFaceFront, InteractiveCard, cardDisplayName } from '@/components/cards/CardFace';
import { GradientButton } from '@/components/ui/Button';
import { useIsMobile } from '@/hooks/useMediaQuery';
import type { RevealDetails, VirtualCard } from '@/lib/types';

export interface CardDeck3DProps {
  cards: VirtualCard[];
  activeId: string | null;
  onSelect: (id: string) => void;
  reveal: RevealDetails | null;
  revealLoading: boolean;
  flipped: boolean;
  onFlippedChange: (flipped: boolean) => void;
  onCreateCard?: () => void;
  className?: string;
}

/** Cards ordered front-first around the active card (others keep their order). */
export function orderAroundActive(cards: VirtualCard[], activeId: string | null): VirtualCard[] {
  if (cards.length === 0) return [];
  const front = cards.find((c) => c.id === activeId) ?? cards[0];
  return [front, ...cards.filter((c) => c.id !== front.id)];
}

export function CardDeck3D({
  cards,
  activeId,
  onSelect,
  reveal,
  revealLoading,
  flipped,
  onFlippedChange,
  onCreateCard,
  className = '',
}: CardDeck3DProps) {
  const mobile = useIsMobile();
  const reduce = useReducedMotion();
  const ordered = useMemo(() => orderAroundActive(cards, activeId), [cards, activeId]);
  const front = ordered[0] ?? null;
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  // Selecting a different card always flips back and drops any revealed details.
  // The callback lives in a ref so the effect only fires on a real card change.
  const onFlippedChangeRef = useRef(onFlippedChange);
  onFlippedChangeRef.current = onFlippedChange;
  const frontId = front?.id ?? null;
  useEffect(() => {
    onFlippedChangeRef.current(false);
  }, [frontId]);

  const stepX = mobile ? 14 : 30;
  const stepY = mobile ? 12 : 20;

  function cycle(direction: 1 | -1) {
    if (ordered.length < 2) return;
    const index = ordered.findIndex((c) => c.id === front?.id);
    const next = ordered[(index + direction + ordered.length) % ordered.length];
    onSelect(next.id);
  }

  function onTouchStart(e: TouchEvent<HTMLDivElement>) {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  }
  function onTouchEnd(e: TouchEvent<HTMLDivElement>) {
    const start = touchStart.current;
    const t = e.changedTouches[0];
    touchStart.current = null;
    if (!start) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) cycle(dx < 0 ? 1 : -1);
  }

  if (!front) {
    return (
      <div className={className}>
        <div className="glass-panel flex aspect-[1.586] w-full flex-col items-center justify-center gap-4 rounded-[24px] border-dashed p-6 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-mint-500/20 to-cyan-500/10 text-mint-400 ring-1 ring-mint-500/30">
            <CreditCard className="h-6 w-6" />
          </span>
          <div>
            <p className="font-display text-lg font-semibold text-fog-100">No virtual cards yet</p>
            <p className="mt-1 max-w-xs text-sm text-fog-300">Issue a disposable virtual card for your agent, locked to one merchant and a hard spend cap.</p>
          </div>
          {onCreateCard ? (
            <GradientButton icon={<Plus className="h-4 w-4" />} onClick={onCreateCard}>
              Get your card
            </GradientButton>
          ) : null}
        </div>
      </div>
    );
  }

  const fanSpaceX = Math.min(ordered.length - 1, 4) * stepX;
  const fanSpaceY = Math.min(ordered.length - 1, 4) * stepY;

  return (
    <div className={className}>
      {/* Outer wrapper reserves space for the fan; inner box keeps credit-card proportions. */}
      <div style={{ paddingRight: fanSpaceX, paddingBottom: fanSpaceY }} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <div className="relative w-full" style={{ paddingTop: `${(100 / CARD_ASPECT).toFixed(3)}%` }}>
          <AnimatePresence initial={false}>
            {ordered.map((card, i) => {
              const depth = Math.min(i, 4);
              const isFront = i === 0;
              return (
                <motion.div
                  key={card.id}
                  initial={reduce ? false : { opacity: 0, scale: 0.9, y: 40 }}
                  animate={{
                    opacity: isFront ? 1 : 0.92 - depth * 0.05,
                    x: depth * stepX,
                    y: depth * stepY,
                    rotate: depth * (mobile ? 1.4 : 2.4),
                    scale: 1 - depth * 0.045,
                  }}
                  exit={{ opacity: 0, scale: 0.9, y: 40 }}
                  transition={{ type: 'spring', stiffness: 260, damping: 26, mass: 0.8 }}
                  style={{ zIndex: ordered.length - i, position: 'absolute', inset: 0 }}
                  onClick={() => (isFront ? undefined : onSelect(card.id))}
                  role={isFront ? undefined : 'button'}
                  aria-label={isFront ? undefined : `Bring ${cardDisplayName(card)} to the front`}
                  className={isFront ? 'hover-ring rounded-[24px]' : 'cursor-pointer'}
                  whileHover={isFront || reduce ? undefined : { scale: 1 - depth * 0.045 + 0.02 }}
                >
                  {isFront ? (
                    <InteractiveCard card={card} flipped={flipped} onFlippedChange={onFlippedChange} reveal={reveal} revealLoading={revealLoading} interactive />
                  ) : (
                    <CardFaceFront card={card} showSandbox dimmed />
                  )}
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {ordered.length > 1 ? (
        <div className="mt-5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => cycle(-1)}
              aria-label="Previous virtual card"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-fog-300 transition hover:border-mint-500/40 hover:text-mint-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => cycle(1)}
              aria-label="Next virtual card"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-fog-300 transition hover:border-mint-500/40 hover:text-mint-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="ml-2 font-mono text-xs tabular-nums text-fog-400">
              {(cards.findIndex((c) => c.id === front.id) ?? 0) + 1} / {cards.length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {ordered.map((c, i) => (
              <button
                key={c.id}
                type="button"
                aria-label={`Select ${cardDisplayName(c)}`}
                onClick={() => onSelect(c.id)}
                className={`h-1.5 rounded-full transition-all ${i === 0 ? 'w-6 bg-gradient-to-r from-mint-500 to-cyan-500 shadow-[0_0_10px_rgba(16,185,129,0.6)]' : 'w-1.5 bg-white/15 hover:bg-white/30'}`}
              />
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

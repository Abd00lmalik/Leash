'use client';

import { FlaskConical, History, Radar } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useMode } from '@/components/ModeProvider';
import { CardDeck3D } from '@/components/cards/CardDeck3D';
import { CardControls } from '@/components/dashboard/CardControls';
import { ConsoleAmbientLazy } from '@/components/dashboard/ConsoleAmbientLazy';
import { ConsoleShell, useConsoleActions } from '@/components/dashboard/ConsoleShell';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { OnboardingBanner } from '@/components/dashboard/OnboardingBanner';
import { PaymentCheckoutModal } from '@/components/dashboard/PaymentCheckoutModal';
import { TopupDrawer } from '@/components/dashboard/TopupDrawer';
import { WalletQrModal } from '@/components/dashboard/WalletQrModal';
import { InlineNotice } from '@/components/ui/Loading';
import { useApi, useApiQuery, notifyApiError, useLeashRefresh } from '@/hooks/useApi';
import type { CardDetailResponse, CardListResponse, EventListResponse, PaymentCheckout, RevealDetails } from '@/lib/types';
import { formatUsd } from '@/lib/format';

/** Compact glass quick-link: deep-links into a dedicated console page. */
function QuickLink({
  href,
  icon,
  title,
  copy,
  tone,
}: {
  href: string;
  icon: React.ReactNode;
  title: string;
  copy: string;
  tone: 'mint' | 'violet';
}) {
  const tones = {
    mint: 'from-mint-500/[0.14] to-cyan-500/[0.05] border-mint-500/30 shadow-[0_0_28px_rgba(16,185,129,0.14)] group-hover:border-mint-500/55',
    violet: 'from-indigo-500/[0.16] to-violet-500/[0.05] border-indigo-500/30 shadow-[0_0_28px_rgba(99,102,241,0.16)] group-hover:border-indigo-400/60',
  } as const;
  const text = {
    mint: 'text-mint-300',
    violet: 'text-indigo-300',
  } as const;
  return (
    <Link
      href={href}
      className={`group relative flex items-center gap-4 overflow-hidden rounded-2xl border bg-gradient-to-br p-4 transition-all duration-300 hover:-translate-y-0.5 sm:p-5 ${tones[tone]}`}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] ring-1 ring-white/10 ${text[tone]}`}>
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-base font-semibold tracking-[-0.02em] text-fog-100">{title}</span>
        <span className="mt-0.5 block truncate text-xs leading-relaxed text-fog-400">{copy}</span>
      </span>
      <span aria-hidden className="font-mono text-lg text-fog-500 transition-transform duration-300 group-hover:translate-x-1">
        →
      </span>
    </Link>
  );
}

/**
 * Command Center (/dashboard): calm, executive home. Greeting + onboarding,
 * KPIs, the 3D virtual-card deck with its controls, and quick links to the
 * dedicated sandbox and audit pages. The simulator and the full feed live on
 * their own routes.
 *
 * The page renders ConsoleShell around CommandCenterContent: React context
 * only flows downward, so only a component rendered THROUGH the shell's
 * children (a descendant of the ConsoleActionsContext provider inside
 * ConsoleShell) can call useConsoleActions. The component that renders the
 * shell itself never can, and consuming it there silently produced no-op
 * openCreate/openConnect handlers (dead deck button).
 */
export function CommandCenter() {
  return (
    <ConsoleShell>
      <CommandCenterContent />
    </ConsoleShell>
  );
}

function CommandCenterContent() {
  const { request } = useApi();
  const { mode } = useMode();
  const { openCreate, openConnect } = useConsoleActions();

  const cardsQ = useApiQuery<CardListResponse>('/api/cards', { interval: 45000 });
  const eventsQ = useApiQuery<EventListResponse>('/api/events?limit=80', { interval: 12000 });

  const list = cardsQ.data?.cards ?? [];
  const [activeId, setActiveId] = useState<string | null>(null);
  const listCard = list.find((c) => c.id === activeId) ?? list[0] ?? null;

  // Fresh live state for the selected card; polls every 30s while switching on.
  const detailQ = useApiQuery<CardDetailResponse>(listCard ? `/api/cards/${listCard.id}` : null, {
    interval: listCard?.activation_pending ? 30000 : 90000,
  });
  const activeCard = detailQ.data?.card ?? listCard;
  const cards = useMemo(() => list.map((c) => (c.id === activeCard?.id && activeCard ? activeCard : c)), [list, activeCard]);

  // Reveal state lives in memory only, never localStorage.
  const [flipped, setFlipped] = useState(false);
  const [reveal, setReveal] = useState<RevealDetails | null>(null);
  const [revealLoading, setRevealLoading] = useState(false);

  const [topupOpen, setTopupOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [liveCheckout, setLiveCheckout] = useState<PaymentCheckout | null>(null);

  useEffect(() => {
    setFlipped(false);
    setReveal(null);
  }, [activeCard?.id]);

  const refreshAll = useCallback(() => {
    void cardsQ.refresh();
    void eventsQ.refresh();
    if (listCard) void detailQ.refresh();
  }, [cardsQ, eventsQ, detailQ, listCard]);

  // A hosted checkout completing anywhere in the console (e.g. the shell-level
  // modal for new live cards) re-queries the deck here.
  useLeashRefresh(() => void refreshAll());

  const toggleReveal = useCallback(async () => {
    if (!activeCard) return;
    if (flipped) {
      setFlipped(false);
      setReveal(null);
      return;
    }
    setRevealLoading(true);
    try {
      const detail = await request<CardDetailResponse>(`/api/cards/${activeCard.id}?reveal=true`);
      setReveal((detail.reveal as RevealDetails | undefined) ?? null);
      setFlipped(true);
      void detailQ.refresh();
    } catch (err) {
      notifyApiError(err);
    } finally {
      setRevealLoading(false);
    }
  }, [activeCard, flipped, request, detailQ]);

  // Dropping the flip always wipes the revealed details from memory.
  const handleFlippedChange = useCallback((f: boolean) => {
    setFlipped(f);
    if (!f) setReveal(null);
  }, []);

  const balance = cards.reduce((sum, c) => sum + (Number(c.balance_usd) || 0), 0);

  return (
    <>
      <main className="mx-auto max-w-7xl px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-24 md:px-6 md:pb-16 md:pt-24">
        {/* pb: the floating mobile bottom nav (plus safe-area) never overlaps content. */}
        <section id="overview" className="scroll-mt-28">
          {cardsQ.error && !cardsQ.data ? (
            <InlineNotice tone="rose" className="mb-4">
              <strong className="font-semibold text-rose-100">{cardsQ.error.code}</strong>, {cardsQ.error.message}
              <button type="button" onClick={() => void refreshAll()} className="ml-2 underline underline-offset-4 hover:text-rose-50">
                Retry
              </button>
            </InlineNotice>
          ) : null}

          {/* Mode-aware greeting + collapsible onboarding */}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-400">
                {mode === 'live' ? 'Live Mode · real USDC' : 'Sandbox Mode · testnet'}
              </p>
              <h1 className="font-display text-3xl font-semibold tracking-[-0.025em] text-fog-100 sm:text-4xl">Command Center</h1>
              <p className="mt-1.5 text-sm text-fog-300">
                {cards.length === 0
                  ? 'Issue your first disposable virtual card to put your agent on a Leash.'
                  : `${cards.length} virtual card${cards.length === 1 ? '' : 's'} · ${formatUsd(balance, { precise: true })} under guard.`}
              </p>
            </div>
          </div>
          <OnboardingBanner cards={cards} counts={eventsQ.data?.counts ?? null} onConnect={openConnect} />
          <div className="mt-4">
            <KpiStrip cards={cards} counts={eventsQ.data?.counts ?? null} />
          </div>
        </section>

        {/* Deck + controls: the executive center of the page */}
        <section id="cards" className="relative mt-8 grid scroll-mt-28 gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <ConsoleAmbientLazy />
          <div className="relative z-10 min-w-0">
            <div className="mb-5 flex items-end justify-between gap-3">
              <div>
                <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-400">Your virtual cards</p>
                <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-fog-100">
                  Deck <span className="font-mono text-sm font-normal text-fog-500">{cards.length} card{cards.length === 1 ? '' : 's'}</span>
                </h2>
              </div>
            </div>
            {cardsQ.loading ? (
              <div className="aspect-[1.586] w-full animate-pulse rounded-[24px] bg-white/[0.05]" />
            ) : (
              <CardDeck3D
                cards={cards}
                activeId={activeCard?.id ?? null}
                onSelect={setActiveId}
                reveal={reveal}
                revealLoading={revealLoading}
                flipped={flipped}
                onFlippedChange={handleFlippedChange}
                onCreateCard={openCreate}
              />
            )}
            <p className="mt-3 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-fog-600 sm:text-left">
              Swipe or tap a card to bring it forward · hover for glare
            </p>
          </div>
          <div className="relative z-10 min-w-0">
            {activeCard ? (
              <CardControls
                card={activeCard}
                reveal={reveal}
                revealLoading={revealLoading}
                flipped={flipped}
                onToggleReveal={() => void toggleReveal()}
                onOpenTopup={() => setTopupOpen(true)}
                onWallet={() => setWalletOpen(true)}
                onRefresh={() => void refreshAll()}
              />
            ) : cardsQ.error ? (
              <InlineNotice tone="rose">Your virtual cards could not be loaded. {cardsQ.error.message}</InlineNotice>
            ) : (
              <div className="glass-panel rounded-3xl p-8 text-center text-sm text-fog-300">
                Get your first disposable virtual card to unlock controls, top-ups and Apple Pay / Google Pay.
              </div>
            )}
          </div>
        </section>

        {/* Quick links to the dedicated pages */}
        <section className="mt-8 grid gap-4 sm:grid-cols-2">
          <QuickLink
            href="/sandbox"
            icon={<FlaskConical className="h-5 w-5" />}
            title="Test an Attack in Sandbox"
            copy="Fire lookalikes, injections and over-budget charges at your agent in the adversarial lab."
            tone="mint"
          />
          <QuickLink
            href="/activity"
            icon={<History className="h-5 w-5" />}
            title="View Full Audit Trail"
            copy="Every HMAC-verified webhook, transaction and OTP code, searchable and inspectable."
            tone="violet"
          />
        </section>

        {/* Perimeter hint */}
        <p className="mt-10 flex items-center justify-center gap-2 text-center font-mono text-[10px] uppercase tracking-[0.18em] text-fog-600">
          <Radar className="h-3.5 w-3.5 text-mint-500/60" />
          {mode === 'live' ? 'Live perimeter · real USDC cards only' : 'Sandbox perimeter · fake funds, real firewall'}
        </p>
      </main>

      <TopupDrawer
        open={topupOpen}
        onClose={() => setTopupOpen(false)}
        card={activeCard}
        onDone={() => void refreshAll()}
        onLivePayment={setLiveCheckout}
      />
      <WalletQrModal open={walletOpen} onClose={() => setWalletOpen(false)} cardId={activeCard?.id ?? null} />
      <PaymentCheckoutModal
        open={liveCheckout != null}
        onClose={() => setLiveCheckout(null)}
        checkout={liveCheckout}
        onCompleted={() => void refreshAll()}
      />
    </>
  );
}

'use client';

import { Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { CardDeck3D } from '@/components/cards/CardDeck3D';
import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { CardControls } from '@/components/dashboard/CardControls';
import { CreateCardModal } from '@/components/dashboard/CreateCardModal';
import { KpiStrip } from '@/components/dashboard/KpiStrip';
import { SandboxPanel } from '@/components/dashboard/SandboxPanel';
import { TopupDrawer } from '@/components/dashboard/TopupDrawer';
import { WalletQrModal } from '@/components/dashboard/WalletQrModal';
import { BottomNav, DesktopNav, MobileHeader, useActiveSection } from '@/components/nav/Navigation';
import { GradientButton } from '@/components/ui/Button';
import { InlineNotice, Splash } from '@/components/ui/Loading';
import { useApi, useApiQuery, notifyApiError } from '@/hooks/useApi';
import { useAuth } from '@/hooks/useAuth';
import type { CardDetailResponse, CardListResponse, EventListResponse, RevealDetails, VirtualCard } from '@/lib/types';

const SECTION_IDS = ['overview', 'cards', 'sandbox', 'activity'] as const;

/** Firewall Console: KPIs, 3D deck + controls, sandbox, live activity. */
export function Dashboard() {
  const { status, user, logout } = useAuth();
  const { request } = useApi();
  const router = useRouter();
  const activeSection = useActiveSection([...SECTION_IDS]);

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

  // Reveal state lives in memory only \u2014 never localStorage.
  const [flipped, setFlipped] = useState(false);
  const [reveal, setReveal] = useState<RevealDetails | null>(null);
  const [revealLoading, setRevealLoading] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [topupOpen, setTopupOpen] = useState(false);
  const [walletOpen, setWalletOpen] = useState(false);
  const [sandboxCardId, setSandboxCardId] = useState<string | null>(null);

  useEffect(() => {
    if (status === 'unauthenticated') router.replace('/');
  }, [status, router]);

  useEffect(() => {
    setFlipped(false);
    setReveal(null);
  }, [activeCard?.id]);

  const refreshAll = useCallback(() => {
    void cardsQ.refresh();
    void eventsQ.refresh();
    if (listCard) void detailQ.refresh();
  }, [cardsQ, eventsQ, detailQ, listCard]);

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

  if (status !== 'authenticated') return <Splash />;

  const openCreate = () => setCreateOpen(true);
  const sandboxCard = cards.find((c) => c.id === sandboxCardId) ?? activeCard ?? null;

  return (
    <>
      <DesktopNav user={user} onLogout={() => void logout()} onCreateCard={openCreate} />
      <MobileHeader user={user} onLogout={() => void logout()} />
      <BottomNav active={activeSection} onCreateCard={openCreate} />

      <main className="mx-auto max-w-7xl px-4 pb-32 pt-24 md:px-6 md:pb-16 md:pt-24">
        <section id="overview" className="scroll-mt-28">
          {cardsQ.error && !cardsQ.data ? (
            <InlineNotice tone="rose" className="mb-4">
              <strong className="font-semibold text-rose-100">{cardsQ.error.code}</strong> \u2014 {cardsQ.error.message}
              <button type="button" onClick={() => void refreshAll()} className="ml-2 underline underline-offset-4 hover:text-rose-50">
                Retry
              </button>
            </InlineNotice>
          ) : null}
          <KpiStrip cards={cards} counts={eventsQ.data?.counts ?? null} />
        </section>

        <section id="cards" className="mt-8 grid scroll-mt-28 gap-6 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="min-w-0">
            <div className="mb-5 flex items-end justify-between gap-3">
              <div>
                <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-mint-400">Your virtual cards</p>
                <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-fog-100">
                  Deck <span className="font-mono text-sm font-normal text-fog-500">{cards.length} card{cards.length === 1 ? '' : 's'}</span>
                </h2>
              </div>
              <GradientButton size="sm" variant="glass" icon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                New card
              </GradientButton>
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
              Swipe or tap a card to bring it forward \u00b7 hover for glare
            </p>
          </div>
          <div className="min-w-0">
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

        <section id="sandbox" className="mt-8 scroll-mt-28">
          <SandboxPanel
            cards={cards}
            activeCardId={sandboxCardId ?? activeCard?.id ?? null}
            onSelectCard={setSandboxCardId}
            onSimulated={() => {
              void cardsQ.refresh();
              void eventsQ.refresh();
              void detailQ.refresh();
            }}
          />
        </section>

        <section id="activity" className="mt-8 scroll-mt-28">
          <ActivityFeed events={eventsQ.data?.events ?? []} cards={cards} loading={eventsQ.loading} refreshing={eventsQ.refreshing} onRefresh={() => void eventsQ.refresh()} />
        </section>
      </main>

      <CreateCardModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(card: VirtualCard) => {
          setActiveId(card.id);
          void cardsQ.refresh();
          void eventsQ.refresh();
        }}
      />
      <TopupDrawer open={topupOpen} onClose={() => setTopupOpen(false)} card={activeCard} onDone={() => void refreshAll()} />
      <WalletQrModal open={walletOpen} onClose={() => setWalletOpen(false)} cardId={activeCard?.id ?? null} />
    </>
  );
}

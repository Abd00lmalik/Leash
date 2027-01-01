'use client';

import { Webhook } from 'lucide-react';

import { ActivityFeed } from '@/components/dashboard/ActivityFeed';
import { ConsoleShell } from '@/components/dashboard/ConsoleShell';
import { useApiQuery } from '@/hooks/useApi';
import type { CardListResponse, EventListResponse } from '@/lib/types';

/**
 * Audit Trail (/activity): full-page telemetry console. Searchable,
 * filterable, per-event mode badges and an expandable raw webhook payload
 * drawer for technical inspection.
 */
export function ActivityConsole() {
  const eventsQ = useApiQuery<EventListResponse>('/api/events?limit=200', { interval: 12000 });
  const cardsQ = useApiQuery<CardListResponse>('/api/cards', { interval: 45000 });

  return (
    <ConsoleShell>
      <main className="telemetry-bg mx-auto max-w-5xl px-4 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-24 md:px-6 md:pb-16 md:pt-24">
        <div className="mb-6">
          <p className="mb-1 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-300">
            <Webhook className="h-3.5 w-3.5" /> Telemetry console · HMAC-verified
          </p>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.025em] text-fog-100 sm:text-4xl">Live audit trail</h1>
          <p className="mt-1.5 max-w-xl text-sm text-fog-300">
            Every Vibed webhook, transaction, veto and 3-D Secure code, streamed in and searchable. Click any row to inspect the raw
            signed payload.
          </p>
        </div>

        <ActivityFeed
          events={eventsQ.data?.events ?? []}
          cards={cardsQ.data?.cards ?? []}
          loading={eventsQ.loading}
          refreshing={eventsQ.refreshing}
          onRefresh={() => void eventsQ.refresh()}
          limit={40}
        />
      </main>
    </ConsoleShell>
  );
}

'use client';

import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpCircle,
  Ban,
  CreditCard,
  KeyRound,
  RefreshCw,
  ChevronDown,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Snowflake,
  Sun,
  Wifi,
  FlaskConical,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { LivePill, SandboxPill } from '@/components/ui/Pill';
import { CopyButton } from '@/components/ui/CopyButton';
import { GlassPanel } from '@/components/ui/Glass';
import { EVENT_LABELS, formatUsd, relativeTime } from '@/lib/format';
import type { CardEvent, VirtualCard } from '@/lib/types';

type Filter = 'all' | 'transactions' | 'vetoes' | 'otp';

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'transactions', label: 'Transactions' },
  { id: 'vetoes', label: 'Vetoes' },
  { id: 'otp', label: 'OTP Codes' },
];

const TRANSACTION_EVENTS = new Set(['card.transaction', 'topup.requested', 'topup.completed', 'topup.failed']);
const VETO_EVENTS = new Set(['firewall.veto', 'firewall.allow', 'firewall.review']);

function matches(filter: Filter, event: CardEvent): boolean {
  if (filter === 'transactions') return TRANSACTION_EVENTS.has(event.event_type);
  if (filter === 'vetoes') return VETO_EVENTS.has(event.event_type);
  if (filter === 'otp') return event.event_type === 'card.otp';
  return true;
}

function EventIcon({ type, status }: { type: string; status: string | null }) {
  const cls = 'h-4 w-4';
  const tone = (ok: boolean, amber = false) =>
    ok ? 'bg-mint-500/15 text-mint-400 ring-mint-500/30' : amber ? 'bg-amber-500/15 text-amber-300 ring-amber-500/30' : 'bg-rose-500/15 text-rose-400 ring-rose-500/30';
  let icon: React.ReactNode;
  let wrapper = tone(true);
  switch (type) {
    case 'card.issued':
    case 'card.activated':
      icon = <CreditCard className={cls} />;
      break;
    case 'card.frozen':
      icon = <Snowflake className={cls} />;
      wrapper = tone(false);
      break;
    case 'card.unfrozen':
      icon = <Sun className={cls} />;
      break;
    case 'topup.completed':
    case 'topup.requested':
      icon = <ArrowUpCircle className={cls} />;
      break;
    case 'topup.failed':
    case 'card.failed':
      icon = <Ban className={cls} />;
      wrapper = tone(false);
      break;
    case 'card.transaction':
      icon = <ShoppingBag className={cls} />;
      wrapper = tone(status !== 'declined');
      break;
    case 'card.otp':
    case 'wallet_code.created':
      icon = <KeyRound className={cls} />;
      wrapper = tone(false, true);
      break;
    case 'firewall.veto':
      icon = <ShieldAlert className={cls} />;
      wrapper = tone(false);
      break;
    case 'firewall.allow':
    case 'firewall.review':
      icon = <ShieldCheck className={cls} />;
      wrapper = tone(type === 'firewall.allow', type === 'firewall.review');
      break;
    default:
      icon = type.startsWith('firewall.') ? <FlaskConical className={cls} /> : <Wifi className={cls} />;
  }
  return <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ring-1 ${wrapper}`}>{icon}</span>;
}

/** Live webhook & audit feed with sliding rows, filter pills and a SANDBOX pill on test events. */
export function ActivityFeed({
  events,
  cards,
  loading,
  refreshing,
  onRefresh,
  limit = 14,
}: {
  events: CardEvent[];
  cards: VirtualCard[];
  loading: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  limit?: number;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [showAll, setShowAll] = useState(false);
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    setShowAll(false);
  }, [filter, search]);

  const cardLabel = useMemo(() => new Map(cards.map((c) => [c.id, c])), [cards]);
  const needle = search.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      events
        .filter((e) => matches(filter, e))
        .filter((e) => {
          if (!needle) return true;
          const label = EVENT_LABELS[e.event_type] ?? e.event_type;
          const card = e.card_id ? cardLabel.get(e.card_id) : undefined;
          const haystack = [
            label,
            e.event_type,
            e.merchant ?? '',
            e.status ?? '',
            card?.label ?? '',
            e.vibed_card_id ?? '',
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(needle);
        }),
    [events, filter, needle, cardLabel],
  );
  const visible = showAll ? filtered : filtered.slice(0, limit);

  const summary = useMemo(
    () => ({
      vetoes: events.filter((e) => e.event_type === 'firewall.veto').length,
      declines: events.filter((e) => e.event_type === 'card.transaction' && e.status === 'declined').length,
    }),
    [events],
  );

  return (
    <GlassPanel className="p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="mb-1 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-violet-300">Live webhooks · audit trail</p>
          <h2 className="font-display text-2xl font-semibold tracking-[-0.025em] text-fog-100">Activity</h2>
          <p className="mt-1 text-sm text-fog-300">
            Every Vibed event lands here: {summary.vetoes} veto{summary.vetoes === 1 ? '' : 's'}, {summary.declines} decline{summary.declines === 1 ? '' : 's'}.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs text-fog-300 transition hover:border-mint-500/40 hover:text-mint-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fog-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events, merchants, cards…"
            aria-label="Search audit events"
            className="w-full rounded-xl border border-white/10 bg-obsidian-950/60 py-2 pl-9 pr-3 font-mono text-xs text-fog-100 outline-none transition placeholder:text-fog-600 focus:border-mint-500/50 focus:ring-1 focus:ring-mint-500/30"
          />
        </div>
        <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-fog-500">
          <span className="pill-pulse inline-block h-2 w-2 rounded-full bg-gradient-to-br from-mint-400 to-cyan-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
          live
        </span>
      </div>

      <LayoutGroup id="activity-filters">
        <div role="tablist" className="mt-4 flex flex-wrap gap-1 rounded-xl border border-white/10 bg-obsidian-950/50 p-1">
          {FILTERS.map((f) => {
            const active = f.id === filter;
            const count = f.id === 'all' ? events.length : events.filter((e) => matches(f.id, e)).length;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={`relative rounded-lg px-3 py-1.5 text-xs font-semibold transition ${active ? 'text-obsidian-950' : 'text-fog-300 hover:text-fog-100'}`}
              >
                {active ? (
                  <motion.span layoutId={reduce ? undefined : 'activity-filter-indicator'} className="absolute inset-0 rounded-lg bg-gradient-to-br from-mint-500 to-cyan-500 shadow-[0_0_16px_rgba(16,185,129,0.35)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
                ) : null}
                <span className="relative">
                  {f.label} <span className={`ml-1 font-mono tabular-nums ${active ? 'text-obsidian-950/70' : 'text-fog-500'}`}>{count}</span>
                </span>
              </button>
            );
          })}
        </div>
      </LayoutGroup>

      {loading ? (
        <div className="mt-4 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-white/[0.05]" />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-fog-400">
          {filter === 'all' ? 'No events yet. Issue a virtual card or run a sandbox scenario to see webhooks stream in.' : 'Nothing matches this filter yet.'}
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          <AnimatePresence initial={false}>
            {visible.map((event) => {
              const card = event.card_id ? cardLabel.get(event.card_id) : undefined;
              const label = EVENT_LABELS[event.event_type] ?? event.event_type;
              return (
                <motion.li
                  key={event.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0, y: -14, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                  className={`rounded-xl border transition ${
                    expanded === event.id ? 'border-mint-500/30 bg-white/[0.05]' : 'glass-panel-hover border-white/5 bg-white/[0.03]'
                  }`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setExpanded(expanded === event.id ? null : event.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setExpanded(expanded === event.id ? null : event.id);
                    }}
                    aria-expanded={expanded === event.id}
                    className="flex cursor-pointer items-start gap-3 p-3 outline-none"
                  >
                    <EventIcon type={event.event_type} status={event.status} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <p className="text-sm font-medium text-fog-100">{label}</p>
                        {event.is_test ? <SandboxPill /> : <LivePill />}
                        {event.status ? <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-fog-500">{event.status}</span> : null}
                      </div>
                      <p className="mt-0.5 truncate font-mono text-xs text-fog-400">
                        {card ? `${card.label?.trim() || 'Virtual card'} · ····${card.last4 ?? '····'}` : event.vibed_card_id ?? 'N/A'}
                        {event.merchant ? ` · ${event.merchant}` : ''}
                      </p>
                      {event.event_type === 'card.otp' && event.otp_code ? (
                        <div className="mt-2 flex items-center gap-2">
                          <span className="font-mono text-lg font-semibold tracking-[0.2em] text-amber-200">{event.otp_code}</span>
                          <CopyButton value={event.otp_code} label="Copy code" />
                        </div>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right">
                      {event.amount_usd != null ? (
                        <p className={`font-mono text-sm tabular-nums ${event.amount_usd < 0 ? 'text-fog-100' : 'text-mint-300'}`}>
                          {event.amount_usd > 0 ? '+' : ''}
                          {formatUsd(event.amount_usd, { precise: true })}
                        </p>
                      ) : null}
                      <p className="flex items-center justify-end gap-1 text-[11px] text-fog-500">
                        {relativeTime(event.created_at)}
                        <ChevronDown className={`h-3 w-3 transition-transform ${expanded === event.id ? 'rotate-180 text-mint-300' : ''}`} />
                      </p>
                    </div>
                  </div>
                  {expanded === event.id ? (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden border-t border-white/5"
                    >
                      <p className="px-3 pt-2 font-mono text-[10px] uppercase tracking-[0.14em] text-fog-500">Raw webhook payload · HMAC-verified</p>
                      <pre className="mx-3 my-2 max-h-56 overflow-auto rounded-lg bg-obsidian-950/80 p-3 font-mono text-[11px] leading-relaxed text-fog-300 ring-1 ring-white/5">
                        {JSON.stringify(event.raw_payload ?? { note: 'No raw payload stored for this event.' }, null, 2)}
                      </pre>
                    </motion.div>
                  ) : null}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
      {filtered.length > limit ? (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-3 w-full rounded-xl border border-white/10 py-2 text-xs font-semibold text-fog-300 transition hover:border-mint-500/40 hover:text-mint-200">
          {showAll ? 'Show less' : `Show ${filtered.length - limit} more`}
        </button>
      ) : null}
    </GlassPanel>
  );
}

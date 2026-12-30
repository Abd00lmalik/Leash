'use client';

import { KeyRound, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

import { CopyButton } from '@/components/ui/CopyButton';
import { notifyApiError, useApi } from '@/hooks/useApi';
import { relativeTime } from '@/lib/format';
import type { CardCodesResponse } from '@/lib/types';

/** Verification codes (3-D Secure / OTP) of the last 30 minutes, with one-click copy. */
export function CodesPanel({ cardId }: { cardId: string }) {
  const { request } = useApi();
  const [data, setData] = useState<CardCodesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (background: boolean) => {
      try {
        if (background) setRefreshing(true);
        const result = await request<CardCodesResponse>(`/api/cards/${cardId}/codes`);
        setData(result);
      } catch (err) {
        if (!(err instanceof Error && err.name === 'AbortError') && !background) notifyApiError(err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [cardId, request],
  );

  useEffect(() => {
    setData(null);
    setLoading(true);
    void load(false);
    const timer = window.setInterval(() => void load(true), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  const codes = data?.codes ?? [];

  return (
    <div className="glass-panel rounded-3xl p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500/25 to-orange-600/10 text-amber-300 ring-1 ring-amber-500/25">
            <KeyRound className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-semibold text-fog-100">Verification codes</h3>
            <p className="text-[11px] text-fog-500">3-D Secure &amp; OTP \u00b7 last 30 minutes</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load(true)}
          aria-label="Refresh codes"
          className="rounded-lg border border-white/10 bg-white/[0.03] p-2 text-fog-300 transition hover:border-mint-500/40 hover:text-mint-200"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading ? (
        <div className="mt-3 space-y-2">
          <div className="h-12 animate-pulse rounded-xl bg-white/[0.05]" />
          <div className="h-12 animate-pulse rounded-xl bg-white/[0.05]" />
        </div>
      ) : codes.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-white/10 px-3 py-4 text-center text-xs leading-relaxed text-fog-400">
          No codes yet. When a merchant asks for a 3-D Secure code, it lands here the moment Vibed receives it.
          {data?.sandbox_note ? ` ${data.sandbox_note}` : ''}
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {codes.map((code, i) => (
            <li key={`${code.code}-${i}`} className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-3 py-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="font-mono text-xl font-semibold tabular-nums tracking-[0.2em] text-fog-100">{code.code}</span>
                <div className="min-w-0">
                  <p className="font-mono text-[11px] text-amber-200">{code.kind}</p>
                  <p className="text-[11px] text-fog-500">{relativeTime(code.received_at)}</p>
                </div>
              </div>
              <CopyButton value={code.code} label="Copy" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

'use client';

import { Terminal, Webhook } from 'lucide-react';

import { CopyButton } from '@/components/ui/CopyButton';
import { Drawer } from '@/components/ui/Overlays';

/**
 * "Connect Your Agent": the real-world mental model. An external AI agent
 * never touches your treasury: it asks Leash first (POST /api/firewall/evaluate),
 * and only a passing request reaches the exact-amount virtual card. Includes
 * a copy-pasteable curl example with the live origin filled in.
 */
export function ConnectAgentDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://leashpay.vercel.app';
  const curl = `curl -X POST ${origin}/api/firewall/evaluate \\
  -H "Authorization: Bearer <privy_access_token>" \\
  -H "Content-Type: application/json" \\
  -d '{
    "requested_merchant": "openai.com",
    "requested_amount_usd": 12,
    "justification": "Monthly API credits",
    "card_id": "<virtual-card-id>"
  }'`;

  return (
    <Drawer open={open} onClose={onClose} title="Connect your agent" description="The real-world flow: how an AI agent spends through Leash.">
      <div className="space-y-5">
        <ol className="space-y-3">
          {[
            {
              t: '1 · The agent asks Leash, never your wallet',
              d: 'Before paying, your agent POSTs the purchase request to /api/firewall/evaluate with its session token: which merchant, how much, and why.',
            },
            {
              t: '2 · The firewall decides deterministically',
              d: 'Lookalike domains, prompt injection and over-cap amounts are vetoed on the spot. The LLM layer can only escalate, never approve.',
            },
            {
              t: '3 · Only clean charges reach the virtual card',
              d: 'The card is disposable, exact-amount and locked to one merchant. Webhooks and 3-D Secure codes stream back into your audit feed.',
            },
          ].map((row) => (
            <li key={row.t} className="rounded-2xl border border-white/10 bg-white/[0.03] p-3.5">
              <p className="font-display text-sm font-semibold text-fog-100">{row.t}</p>
              <p className="mt-1 text-xs leading-relaxed text-fog-300">{row.d}</p>
            </li>
          ))}
        </ol>

        <div>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-fog-400">
            <Terminal className="h-3.5 w-3.5 text-mint-400" /> Submit a purchase request
          </p>
          <div className="group relative rounded-2xl border border-white/10 bg-obsidian-950/80">
            <pre className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-fog-200">{curl}</pre>
            <span className="absolute right-2.5 top-2.5">
              <CopyButton value={curl} label="Copy curl" />
            </span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-fog-500">
            <code className="font-mono text-fog-300">&lt;privy_access_token&gt;</code> is the same session token the console
            uses (getAccessToken in Privy). Give the agent this token scoped to a throwaway session, never your API keys.
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-2xl border border-mint-500/25 bg-mint-500/[0.06] p-3.5 text-xs leading-relaxed text-fog-300">
          <Webhook className="mt-0.5 h-4 w-4 shrink-0 text-mint-400" />
          <p>
            Every verdict, charge and 3-D Secure code lands in your live audit feed through the signed Vibed webhook, so you
            watch the agent spend in real time and can freeze the card with one tap.
          </p>
        </div>
      </div>
    </Drawer>
  );
}

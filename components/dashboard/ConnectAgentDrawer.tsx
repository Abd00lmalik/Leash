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
  const responseJson = `{
  "verdict": "allow",
  "approved": true,
  "risk_score": 0.06,
  "reasons": ["Merchant matches the card policy"],
  "remaining_cap_usd": 13.00
}`;

  return (
    <Drawer open={open} onClose={onClose} title="Connect your agent" description="Three steps: create a virtual card, fund it, then hand the agent one endpoint.">
      <div className="space-y-5">
        <ol className="space-y-3">
          {[
            {
              t: '1 · Create a virtual card',
              d: 'In the Command Center, issue a disposable card locked to one merchant with a hard spend cap. In Live Mode you fund it yourself at a USDC checkout; in Sandbox Mode it is free testnet money.',
            },
            {
              t: '2 · Fund the card',
              d: 'Top the card up (or complete the hosted checkout in Live Mode). The card switches on a few minutes after its first load and its balance becomes the agent ceiling.',
            },
            {
              t: '3 · Give the agent one endpoint',
              d: 'The agent never touches your wallet: before paying it POSTs the purchase request to /api/firewall/evaluate and acts on the JSON answer below. Lookalikes, injections and over-cap amounts are vetoed deterministically; the LLM layer can only escalate, never approve.',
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
            <Terminal className="h-3.5 w-3.5 text-mint-400" /> Ask Leash (copy this)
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
            <code className="font-mono text-fog-300">&lt;virtual-card-id&gt;</code> is the id shown on the card in your deck.
          </p>
        </div>

        <div>
          <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-fog-400">
            <Webhook className="h-3.5 w-3.5 text-mint-400" /> The answer your agent acts on
          </p>
          <div className="group relative rounded-2xl border border-mint-500/25 bg-obsidian-950/80">
            <pre className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-fog-200">{responseJson}</pre>
            <span className="absolute right-2.5 top-2.5">
              <CopyButton value={responseJson} label="Copy JSON" />
            </span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-fog-500">
            <span className="font-mono text-mint-300">approved</span> tells the agent to proceed immediately and
            <span className="font-mono text-rose-300"> anything else</span> to stop. Use
            <span className="font-mono text-fog-300"> remaining_cap_usd</span> to size the next request: it is the most a
            follow-up ask can still pass with (the lower of the card's spend cap and its current balance).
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

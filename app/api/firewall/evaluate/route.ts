import { authenticate } from '@/lib/auth';
import { cardNotFound, errorResponse, parseBody } from '@/lib/api';
import { ensureUser, getCardForUser, logAgentRequest, logCardEvent } from '@/lib/db';
import { firewallEvaluateSchema, type FirewallEvaluateBody } from '@/lib/schemas';
import { resolveMode } from '@/lib/vibed';
import { screenAgentRequest } from '@/lib/firewall';

/**
 * POST /api/firewall/evaluate: screen an AI agent purchase request.
 *
 * Body: { requested_merchant, requested_amount_usd, justification,
 *         source_prompt?, card_id? }
 * When card_id is supplied (must be owned by the caller), the card's
 * allowed_merchant / max_spend_usd / balance feed the deterministic rules.
 * The verdict, risk score and reasons are logged to agent_requests (and
 * card_events when a card is involved) and returned.
 *
 * Response (the agent-facing contract): { request_id, card_id, verdict,
 * approved, risk_score, reasons, remaining_cap_usd, checks, llm_enriched }.
 * `approved` is true exactly when verdict is allow, and
 * `remaining_cap_usd` is the most a follow-up request could still pass with
 * (the lower of the card's per-request cap and its balance), so an agent
 * can act on the answer immediately.
 */
export async function POST(req: Request) {
  try {
    const auth = await authenticate(req);
    const user = await ensureUser(auth);

    const parsed = await parseBody(req, firewallEvaluateSchema);
    if (!parsed.ok) return parsed.response;
    const body: FirewallEvaluateBody = parsed.data;
    const isTest = resolveMode(req) === 'sandbox';

    let cardId: string | null = null;
    let allowedMerchant: string | null = null;
    let maxSpendUsd: number | null = null;
    let balanceUsd: number | null = null;

    if (body.card_id) {
      const card = await getCardForUser(body.card_id, user.id, isTest);
      if (!card) return cardNotFound(body.card_id);
      cardId = card.id;
      allowedMerchant = card.allowed_merchant;
      maxSpendUsd = card.max_spend_usd;
      balanceUsd = card.balance_usd;
    }

    const result = await screenAgentRequest({
      requestedMerchant: body.requested_merchant,
      requestedAmountUsd: body.requested_amount_usd,
      justification: body.justification,
      sourcePrompt: body.source_prompt ?? null,
      allowedMerchant,
      maxSpendUsd,
      cardBalanceUsd: balanceUsd,
    });

    const request = await logAgentRequest({
      user_id: user.id,
      card_id: cardId,
      requested_merchant: body.requested_merchant,
      requested_amount_usd: body.requested_amount_usd,
      justification: body.justification,
      source_prompt: body.source_prompt ?? null,
      firewall_verdict: result.verdict,
      risk_score: result.riskScore,
      risk_reasons: result.reasons,
      is_test: isTest,
    });

    if (cardId) {
      await logCardEvent({
        card_id: cardId,
        event_type: `firewall.${result.verdict}`,
        status: result.verdict,
        merchant: body.requested_merchant,
        amount_usd: body.requested_amount_usd,
        raw_payload: { request_id: request.id, verdict: result.verdict, risk_score: result.riskScore, reasons: result.reasons },
        is_test: isTest,
      });
    }

    // Agent-facing surface: `approved` is the boolean agents branch on, and
    // `remaining_cap_usd` is the most a follow-up request could still pass
    // with (min of the card's per-request cap and its current balance).
    const ceilings = [maxSpendUsd, balanceUsd].filter((v): v is number => v != null);
    const remainingCapUsd = cardId ? (ceilings.length > 0 ? Math.max(0, Math.min(...ceilings)) : null) : null;

    return Response.json({
      request_id: request.id,
      card_id: cardId,
      verdict: result.verdict,
      approved: result.verdict === 'allow',
      risk_score: result.riskScore,
      reasons: result.reasons,
      remaining_cap_usd: remainingCapUsd,
      checks: result.checks,
      llm_enriched: result.llmEnriched,
    });
  } catch (err) {
    return errorResponse(err);
  }
}

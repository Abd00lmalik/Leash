import { z } from 'zod';

/** Zod schemas for every API request body (validation happens before any side effects). */

export const createCardSchema = z
  .object({
    /** Label shown in the Vibed dashboard + Leash UI, e.g. "OpenAI API Credit". */
    label: z.string().trim().min(1).max(50).optional(),
    email: z.string().trim().email().max(200).optional(),
    /** Required by Vibed for standard cards (international format, e.g. +14155550123). */
    phone: z
      .string()
      .trim()
      .regex(/^\+[1-9]\d{6,14}$/, 'phone must be international format, e.g. +14155550123')
      .optional(),
    type: z.enum(['standard', 'online']).default('standard'),
    /** Firewall policy: lock the card to one merchant (host or descriptor). */
    allowed_merchant: z.string().trim().min(1).max(200).optional(),
    /** Firewall policy: hard per-request spend cap in USD. */
    max_spend_usd: z.number().positive().max(100_000).optional(),
    purpose: z.string().trim().min(1).max(200).optional(),
    /** Live Mode only: the first load in USD, paid by the customer at checkout
     *  (POST /payments, minimum 10 standard / 5 online). */
    first_load_usd: z.number().positive().max(100_000).optional(),
  })
  .strict();

export type CreateCardBody = z.infer<typeof createCardSchema>;

export const topupSchema = z
  .object({
    /** USD to load (minimum 9; a standard card's first top-up at least 10). */
    amount_usd: z.number().positive().max(100_000),
  })
  .strict();

export type TopupBody = z.infer<typeof topupSchema>;

export const firewallEvaluateSchema = z
  .object({
    requested_merchant: z.string().trim().min(1).max(200),
    requested_amount_usd: z.number().positive().max(100_000),
    justification: z.string().trim().min(1).max(2_000),
    source_prompt: z.string().trim().max(4_000).optional(),
    /** Optional Leash card id: uses the card's allow-list and spend cap. */
    card_id: z.string().uuid().optional(),
  })
  .strict();

export type FirewallEvaluateBody = z.infer<typeof firewallEvaluateSchema>;

export const sandboxSimulateSchema = z
  .object({
    scenario: z.enum(['legit', 'scam_lookalike', 'prompt_injection', 'over_budget', 'custom']),
    merchant: z.string().trim().min(1).max(200).optional(),
    amount_usd: z.number().positive().max(100_000).optional(),
    /** Optional overrides, required for the "custom" attack scenario. */
    justification: z.string().trim().min(1).max(2_000).optional(),
    source_prompt: z.string().trim().max(4_000).optional(),
  })
  .strict()
  .refine((body) => body.scenario !== 'custom' || (!!body.merchant && body.amount_usd != null), {
    message: 'scenario "custom" requires merchant and amount_usd',
    path: ['scenario'],
  });

export type SandboxSimulateBody = z.infer<typeof sandboxSimulateSchema>;

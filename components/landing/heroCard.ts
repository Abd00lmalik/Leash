import type { VirtualCard } from '@/lib/types';

/** Preview virtual card used by the landing hero (WebGL scene and CSS fallback). */
export const HERO_CARD: VirtualCard = {
  id: 'hero-preview',
  user_id: 'preview',
  vibed_card_id: 'pp_test_preview',
  client_ref: 'preview',
  label: 'OpenAI API Credit',
  last4: '1996',
  status: 'active',
  activation_pending: false,
  balance_usd: 25,
  allowed_merchant: 'openai.com',
  max_spend_usd: 25,
  purpose: 'Monthly LLM API budget',
  created_at: '2026-12-30T12:00:00Z',
  is_test: true,
  updated_at: '2026-12-30T12:00:00Z',
};

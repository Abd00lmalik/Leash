/** Small client-safe formatting helpers shared across the UI. */

export function cx(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}

export function formatUsd(amount: number | null | undefined, opts: { compact?: boolean; precise?: boolean } = {}): string {
  if (amount == null || Number.isNaN(amount)) return 'N/A';
  const { compact = false, precise = false } = opts;
  const fractionDigits = precise ? 2 : Math.abs(amount) >= 1000 ? 0 : 2;
  const formatter = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: compact ? 'compact' : 'standard',
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: precise ? 2 : Math.abs(amount) >= 1000 ? 0 : 2,
  });
  return formatter.format(amount);
}

export function formatNumber(n: number, compact = false): string {
  return new Intl.NumberFormat('en-US', { notation: compact ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(n);
}

/** "4242424242429169" → "4242 4242 4242 9169". */
export function formatPan(digits: string | null | undefined): string {
  if (!digits) return '•••• •••• •••• ••••';
  return digits.replace(/\D/g, '').replace(/(.{4})/g, '$1 ').trim();
}

export function maskPan(last4: string | null | undefined): string {
  return `•••• •••• •••• ${last4 ?? '••••'}`;
}

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.round(diff / 1000);
  if (s < 45) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function shortId(id: string | null | undefined, front = 10, back = 4): string {
  if (!id) return 'N/A';
  if (id.length <= front + back + 1) return id;
  return `${id.slice(0, front)}…${id.slice(-back)}`;
}

export function isValidPhone(phone: string): boolean {
  return /^\+[1-9]\d{6,14}$/.test(phone.trim());
}

export function truncateMiddle(value: string, max = 24): string {
  if (value.length <= max) return value;
  const half = Math.floor((max - 1) / 2);
  return `${value.slice(0, half)}…${value.slice(-half)}`;
}

export function isSandboxCard(card: { vibed_card_id: string } | null | undefined): boolean {
  return !!card && /^pp_test_/.test(card.vibed_card_id);
}

export const EVENT_LABELS: Record<string, string> = {
  'card.issued': 'Virtual card issued',
  'card.activated': 'Card switched on',
  'card.failed': 'Card failed',
  'card.frozen': 'Card frozen',
  'card.unfrozen': 'Card unfrozen',
  'topup.requested': 'Top-up requested',
  'topup.completed': 'Top-up completed',
  'topup.failed': 'Top-up failed',
  'card.transaction': 'Transaction',
  'card.otp': 'Verification code',
  'wallet_code.created': 'Wallet link created',
  'firewall.allow': 'Firewall allowed',
  'firewall.veto': 'Firewall veto',
  'firewall.review': 'Firewall review',
  'balance.low': 'API balance low',
  'test.ping': 'Test ping',
};

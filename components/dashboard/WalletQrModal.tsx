'use client';

import { ExternalLink, Fingerprint, Smartphone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';

import { GradientButton } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Overlays';
import { notifyApiError, useApi } from '@/hooks/useApi';
import { useCoarsePointer } from '@/hooks/useMediaQuery';
import type { WalletCodeResponse } from '@/lib/types';

/**
 * Apple Pay / Google Pay: POST /api/cards/[id]/wallet-code returns a fresh,
 * personal, short-lived wallet_link.
 *  - Mobile / coarse pointers: open it directly ("Open in Wallet").
 *  - Desktop: show it as a scannable QR code in a glass modal.
 * The link is never persisted (not in state stores, localStorage or logs).
 */
export function WalletQrModal({ open, onClose, cardId }: { open: boolean; onClose: () => void; cardId: string | null }) {
  const { request } = useApi();
  const coarse = useCoarsePointer();
  const [data, setData] = useState<WalletCodeResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !cardId) {
      setData(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const result = await request<WalletCodeResponse>(`/api/cards/${cardId}/wallet-code`, { method: 'POST' });
        if (cancelled) return;
        if (coarse && result.wallet_link) {
          // Phones: open the wallet directly \u2014 no QR needed.
          window.open(result.wallet_link, '_blank', 'noopener,noreferrer');
          onClose();
          return;
        }
        setData(result);
      } catch (err) {
        if (!cancelled) notifyApiError(err);
        onClose();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, cardId, coarse, request]);

  return (
    <Modal
      open={open && !coarse}
      onClose={onClose}
      icon={<Fingerprint className="h-5 w-5" />}
      title="Add to Apple Pay / Google Pay"
      description="Scan with your phone camera \u2014 Apple Wallet or Google Wallet opens and adds this virtual card."
      size="md"
    >
      {loading || !data ? (
        <div className="flex h-56 items-center justify-center">
          <span className="spinner" />
        </div>
      ) : data.wallet_link ? (
        <div className="flex flex-col items-center gap-4">
          <div className="rounded-3xl border border-white/10 bg-white p-3 shadow-[0_0_40px_rgba(16,185,129,0.18)]">
            <QRCodeSVG value={data.wallet_link} size={208} bgColor="#ffffff" fgColor="#05070B" level="M" />
          </div>
          <p className="text-center text-xs leading-relaxed text-fog-400">
            Single-use, short-lived link. Open it right away; a new one is generated every time you tap the button.
          </p>
          <GradientButton variant="glass" icon={<ExternalLink className="h-4 w-4" />} onClick={() => window.open(data.wallet_link ?? undefined, '_blank', 'noopener,noreferrer')} fullWidth>
            Open on this device
          </GradientButton>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm leading-relaxed text-fog-300">
            This virtual card must be added by hand: in Apple Wallet tap <span className="text-fog-100">+ \u203a Debit or Credit Card</span>, in Google
            Wallet tap <span className="text-fog-100">Add to Wallet \u203a Payment card</span>, then type the details from \u201cShow card details\u201d.
          </p>
          {data.note ? <p className="text-xs text-fog-500">{data.note}</p> : null}
          <GradientButton variant="glass" icon={<Smartphone className="h-4 w-4" />} onClick={onClose} fullWidth>
            Got it
          </GradientButton>
        </div>
      )}
    </Modal>
  );
}

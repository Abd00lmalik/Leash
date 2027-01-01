'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, Sparkles, X, XCircle } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info' | 'veto' | 'allow' | 'pending';

export interface ToastInput {
  title: string;
  message?: string;
  variant?: ToastVariant;
  duration?: number;
}

export interface Toast extends ToastInput {
  id: string;
  variant: ToastVariant;
}

type Listener = (toast: Toast) => void;

/** Module-level bus so any code (hooks, handlers, providers) can emit toasts. */
class ToastBus {
  private listeners = new Set<Listener>();
  subscribe(listener: Listener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
  push(input: ToastInput) {
    const toast: Toast = { ...input, variant: input.variant ?? 'info', id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 8)}` };
    for (const listener of this.listeners) listener(toast);
  }
}

export const toastBus = new ToastBus();

export function pushToast(input: ToastInput) {
  toastBus.push(input);
}

const VARIANT_STYLES: Record<ToastVariant, { bar: string; glow: string }> = {
  success: { bar: 'linear-gradient(180deg,#10B981,#06B6D4)', glow: 'rgba(16,185,129,0.28)' },
  allow: { bar: 'linear-gradient(180deg,#10B981,#06B6D4)', glow: 'rgba(16,185,129,0.28)' },
  error: { bar: 'linear-gradient(180deg,#F43F5E,#DC2626)', glow: 'rgba(244,63,94,0.3)' },
  veto: { bar: 'linear-gradient(180deg,#F43F5E,#DC2626)', glow: 'rgba(244,63,94,0.3)' },
  warning: { bar: 'linear-gradient(180deg,#F59E0B,#EA580C)', glow: 'rgba(245,158,11,0.28)' },
  pending: { bar: 'linear-gradient(180deg,#F59E0B,#EA580C)', glow: 'rgba(245,158,11,0.28)' },
  info: { bar: 'linear-gradient(180deg,#38BDF8,#6366F1)', glow: 'rgba(56,189,248,0.25)' },
};

function ToastIcon({ variant }: { variant: ToastVariant }) {
  const className = 'mt-0.5 h-4 w-4 shrink-0';
  switch (variant) {
    case 'success':
    case 'allow':
      return <CheckCircle2 className={className} style={{ color: '#10B981' }} />;
    case 'error':
      return <XCircle className={className} style={{ color: '#F43F5E' }} />;
    case 'veto':
      return <ShieldAlert className={className} style={{ color: '#F43F5E' }} />;
    case 'warning':
    case 'pending':
      return <AlertTriangle className={className} style={{ color: '#F59E0B' }} />;
    case 'info':
      return <Info className={className} style={{ color: '#38BDF8' }} />;
    default:
      return <Sparkles className={className} style={{ color: '#38BDF8' }} />;
  }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const timers: number[] = [];
    const unsubscribe = toastBus.subscribe((toast) => {
      setToasts((prev) => [...prev.slice(-3), toast]);
      const duration = toast.duration ?? 5200;
      timers.push(window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== toast.id)), duration));
    });
    return () => {
      unsubscribe();
      for (const t of timers) window.clearTimeout(t);
    };
  }, []);

  const reduce = useReducedMotion();

  return (
    <>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:right-4 sm:left-auto sm:px-0"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const style = VARIANT_STYLES[toast.variant] ?? VARIANT_STYLES.info;
            return (
              <motion.div
                key={toast.id}
                layout={!reduce}
                initial={reduce ? { opacity: 0 } : { opacity: 0, y: -16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: 32, scale: 0.96 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                role="status"
                className="glass-panel pointer-events-none relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-2xl p-4 pl-5"
                style={{ boxShadow: `0 12px 40px rgba(0,0,0,0.45), 0 0 28px ${style.glow}` }}
              >
                <span aria-hidden className="absolute inset-y-0 left-0 w-1" style={{ background: style.bar }} />
                <ToastIcon variant={toast.variant} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-fog-100">{toast.title}</p>
                  {toast.message ? <p className="mt-0.5 text-xs leading-relaxed text-fog-300">{toast.message}</p> : null}
                </div>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  className="pointer-events-auto -mr-1 rounded-md p-1 text-fog-500 transition hover:bg-white/5 hover:text-fog-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </>
  );
}

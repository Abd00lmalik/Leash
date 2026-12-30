'use client';

import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

import { EASE_OUT } from '@/components/ui/Glass';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { cx } from '@/lib/format';

function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

function useOverlayBehavior(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);
}

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
}

/** Glass modal with backdrop blur + spring entrance. Portalled to <body> so glass ancestors can't trap it. */
export function Modal({ open, onClose, title, description, children, size = 'md', icon }: ModalProps) {
  const mounted = useMounted();
  const reduce = useReducedMotion();
  useOverlayBehavior(open, onClose);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6"
          role="dialog"
          aria-modal="true"
        >
          <button type="button" aria-label="Close" className="modal-backdrop" onClick={onClose} />
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30, ease: EASE_OUT }}
            className={cx(
              'glass-panel relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-3xl p-6 sm:rounded-3xl',
              size === 'sm' && 'sm:max-w-md',
              size === 'md' && 'sm:max-w-lg',
              size === 'lg' && 'sm:max-w-2xl',
            )}
          >
            <div className="mb-5 flex items-start gap-3">
              {icon ? (
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-mint-500/20 to-cyan-500/10 text-mint-400 ring-1 ring-mint-500/30">
                  {icon}
                </span>
              ) : null}
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-semibold tracking-[-0.025em] text-fog-100">{title}</h2>
                {description ? <p className="mt-1 text-sm leading-relaxed text-fog-300">{description}</p> : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-xl border border-white/10 bg-white/[0.03] p-2 text-fog-300 transition hover:border-white/20 hover:text-fog-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
}

/** Bottom sheet on mobile, right-hand glass drawer on desktop. */
export function Drawer({ open, onClose, title, description, children }: DrawerProps) {
  const mounted = useMounted();
  const mobile = useIsMobile();
  const reduce = useReducedMotion();
  useOverlayBehavior(open, onClose);

  if (!mounted) return null;
  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          key="drawer"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[80]"
          role="dialog"
          aria-modal="true"
        >
          <button type="button" aria-label="Close" className="modal-backdrop" onClick={onClose} />
          <motion.div
            initial={reduce ? { opacity: 0 } : mobile ? { y: '100%' } : { x: '100%' }}
            animate={{ x: 0, y: 0, opacity: 1 }}
            exit={reduce ? { opacity: 0 } : mobile ? { y: '100%' } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 300, damping: 32, ease: EASE_OUT }}
            // `.glass-panel` sets position: relative (unlayered CSS outranks Tailwind utilities),
            // so the drawer's anchor is pinned inline.
            style={{ position: 'absolute' }}
            className={cx(
              'glass-panel overflow-y-auto p-6',
              mobile ? 'inset-x-0 bottom-0 max-h-[88vh] rounded-t-3xl pb-[max(1.5rem,env(safe-area-inset-bottom))]' : 'inset-y-0 right-0 w-full max-w-md rounded-l-3xl',
            )}
          >
            <div className="mb-5 flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-semibold tracking-[-0.025em] text-fog-100">{title}</h2>
                {description ? <p className="mt-1 text-sm leading-relaxed text-fog-300">{description}</p> : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-xl border border-white/10 bg-white/[0.03] p-2 text-fog-300 transition hover:border-white/20 hover:text-fog-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

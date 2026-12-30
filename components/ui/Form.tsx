'use client';

import { motion } from 'framer-motion';
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react';
import { useId } from 'react';

import { cx } from '@/lib/format';

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string | null; children: ReactNode; className?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.12em] text-fog-300">{label}</span>
      {children}
      {error ? (
        <span className="mt-1.5 block text-xs text-rose-400">{error}</span>
      ) : hint ? (
        <span className="mt-1.5 block text-xs text-fog-500">{hint}</span>
      ) : null}
    </label>
  );
}

export const inputClass = cx(
  'w-full rounded-xl border border-white/10 bg-obsidian-950/60 px-3.5 py-2.5 text-sm text-fog-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] outline-none transition',
  'placeholder:text-fog-700 focus:border-mint-500/50 focus:bg-obsidian-950/80 focus:ring-4 focus:ring-mint-500/15',
);

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { className?: string }) {
  return <input className={cx(inputClass, className)} {...rest} />;
}

export function TextArea({
  className,
  compact = false,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { className?: string; /** Shorter box for dense forms. */ compact?: boolean }) {
  return <textarea className={cx(inputClass, compact ? 'min-h-[64px]' : 'min-h-[96px]', 'resize-y leading-relaxed', className)} {...rest} />;
}

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
}

/** Pill group with a sliding gradient indicator (layoutId). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  className,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const layoutId = useId();
  return (
    <div role="tablist" className={cx('inline-flex rounded-xl border border-white/10 bg-obsidian-950/50 p-1', className)}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cx(
              'relative rounded-lg px-3 py-1.5 text-xs font-semibold transition',
              active ? 'text-obsidian-950' : 'text-fog-300 hover:text-fog-100',
            )}
          >
            {active ? <motion.span layoutId={layoutId} className="absolute inset-0 rounded-lg bg-gradient-to-br from-mint-500 to-cyan-500 shadow-[0_0_16px_rgba(16,185,129,0.35)]" transition={{ type: 'spring', stiffness: 400, damping: 32 }} /> : null}
            <span className="relative">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Helper({ children }: { children: ReactNode }) {
  return <p className="text-xs leading-relaxed text-fog-500">{children}</p>;
}

'use client';

import { motion, useReducedMotion, type Variants } from 'framer-motion';
import type { CSSProperties, ReactNode } from 'react';

import { cx } from '@/lib/format';

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

/** Smoked-slate / indigo glass panel with translucent border and mint hover sheen. */
export function GlassPanel({
  children,
  className,
  hover = false,
  style,
  id,
}: {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  style?: CSSProperties;
  id?: string;
}) {
  return (
    <div id={id} className={cx('glass-panel rounded-3xl', hover && 'glass-panel-hover', className)} style={style}>
      {children}
    </div>
  );
}

/** Scroll-linked spring reveal. */
export function Reveal({
  children,
  delay = 0,
  y = 28,
  className,
  once = true,
}: {
  children: ReactNode;
  delay?: number;
  y?: number;
  className?: string;
  once?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, margin: '-60px 0px -60px 0px' }}
      transition={{ duration: 0.8, ease: EASE_OUT, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export const staggerParent: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};

export const staggerChild: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.985 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 220, damping: 26 } },
};

export function StaggerGroup({ children, className, inView = true }: { children: ReactNode; className?: string; inView?: boolean }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return inView ? (
    <motion.div variants={staggerParent} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-40px' }} className={className}>
      {children}
    </motion.div>
  ) : (
    <motion.div variants={staggerParent} initial="hidden" animate="show" className={className}>
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div variants={staggerChild} className={className}>
      {children}
    </motion.div>
  );
}

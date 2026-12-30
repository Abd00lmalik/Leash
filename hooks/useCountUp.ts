'use client';

import { animate, useReducedMotion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';

/** Animated 0 → target number for KPI tiles (re-animates whenever target changes). */
export function useCountUp(target: number, duration = 1.2): number {
  const [value, setValue] = useState(0);
  const previous = useRef(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) {
      previous.current = target;
      setValue(target);
      return;
    }
    const controls = animate(previous.current, target, {
      duration,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setValue(v),
    });
    previous.current = target;
    return () => controls.stop();
  }, [target, duration, reduce]);

  return value;
}

"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";

export function FlowMotion({ children }: { children: React.ReactNode }) {
  const reducedMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  return <motion.div ref={ref} className="sf-flow-motion" data-in-view={inView} initial={false} animate={inView && !reducedMotion ? { opacity: [0.75, 1], y: [6, 0] } : undefined} transition={{ duration: 0.45 }}>
    {children}
  </motion.div>;
}

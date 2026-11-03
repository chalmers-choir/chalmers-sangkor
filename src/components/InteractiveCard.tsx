"use client";

import { motion, useReducedMotion } from "motion/react";

export function InteractiveCard({ children }: { children: React.ReactNode }) {
  const reducedMotion = useReducedMotion();
  return (
    <motion.div
      className="interactive-card"
      initial={false}
      whileHover={reducedMotion ? undefined : { y: -5 }}
      transition={{ type: "spring", stiffness: 280, damping: 24 }}
    >
      {children}
    </motion.div>
  );
}

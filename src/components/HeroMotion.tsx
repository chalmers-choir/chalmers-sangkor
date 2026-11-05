"use client";

import { motion, useReducedMotion } from "motion/react";
import BlurText from "@/components/react-bits/BlurText";

export function HeroMotion({ title }: { title: string }) {
  const reducedMotion = useReducedMotion();
  const lines = title
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return (
    <motion.h1
      className="hero-title"
      aria-label={lines.join(" ")}
      initial={false}
      animate={{ opacity: 1 }}
    >
      {reducedMotion ? (
        lines.map((line, i) => (
          <span key={i} style={{ display: "block" }}>
            {line}
          </span>
        ))
      ) : (
        <span aria-hidden="true">
          {lines.map((line, i) => (
            <BlurText
              key={i}
              text={line}
              className="blur-text"
              delay={65}
              stepDuration={[0.24, 0.3, 0.38][Math.min(i, 2)]}
              distance={14}
              blur={5}
            />
          ))}
        </span>
      )}
    </motion.h1>
  );
}

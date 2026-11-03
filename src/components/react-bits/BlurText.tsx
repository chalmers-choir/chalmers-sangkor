"use client";

// Adapted from React Bits BlurText by David Haz for a single, load-triggered
// word reveal. Original source and license: docs/licenses/react-bits.md.
// Keeping the load-only subset avoids unused looping/interaction state.
import { motion, useReducedMotion } from "motion/react";

type BlurTextProps = {
  text: string;
  delay?: number;
  className?: string;
  stepDuration?: number;
  blur?: number;
  distance?: number;
};

export default function BlurText({
  text,
  delay = 65,
  className,
  stepDuration = 0.3,
  blur = 5,
  distance = 14,
}: BlurTextProps) {
  const reducedMotion = useReducedMotion();
  const words = text.split(" ");
  return (
    <span className={className} style={{ display: "flex", flexWrap: "wrap" }}>
      {words.map((word, index) => (
        <motion.span
          key={`${word}-${index}`}
          style={{ display: "inline-block" }}
          initial={
            reducedMotion
              ? false
              : { filter: `blur(${blur}px)`, opacity: 0, y: distance }
          }
          animate={{ filter: "blur(0px)", opacity: 1, y: 0 }}
          transition={{
            duration: reducedMotion ? 0 : stepDuration * 2,
            delay: reducedMotion ? 0 : (index * delay) / 1000,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {word}
          {index < words.length - 1 ? "\u00a0" : ""}
        </motion.span>
      ))}
    </span>
  );
}

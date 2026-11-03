"use client";

import { motion, useReducedMotion } from "motion/react";
import BlurText from "@/components/react-bits/BlurText";

export function HeroMotion() {
  const reducedMotion = useReducedMotion();
  return (
    <motion.h1
      className="hero-title"
      aria-label="Röster som för oss samman."
      initial={false}
      animate={{ opacity: 1 }}
    >
      {reducedMotion ? (
        <>
          Röster som
          <br />
          för oss
          <br />
          samman.
        </>
      ) : (
        <span aria-hidden="true">
          <BlurText
            text="Röster som"
            className="blur-text"
            delay={65}
            stepDuration={0.24}
            distance={14}
            blur={5}
          />
          <BlurText
            text="för oss"
            className="blur-text"
            delay={65}
            stepDuration={0.3}
            distance={14}
            blur={5}
          />
          <BlurText
            text="samman."
            className="blur-text"
            stepDuration={0.38}
            distance={14}
            blur={5}
          />
        </span>
      )}
    </motion.h1>
  );
}

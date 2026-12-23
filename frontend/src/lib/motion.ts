// The one place motion is defined. Everything animates transform/opacity only.
// Reduced motion is handled globally by <MotionConfig reducedMotion="user">.
import type { Transition, Variants } from "framer-motion";

export const EASE = [0.22, 1, 0.36, 1] as const;

export const spring: Transition = { type: "spring", stiffness: 380, damping: 34 };

/** Fade and slide up. Children of a `stagger` parent arrive one after another. */
export const rise: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.05 } },
};

export const hoverLift = {
  whileHover: { y: -3, transition: { duration: 0.2, ease: EASE } },
  whileTap: { scale: 0.985 },
};

export const press = { whileTap: { scale: 0.96 }, transition: spring };

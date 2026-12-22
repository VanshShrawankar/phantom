// One shared easing + motion system for the whole app (Framer Motion).
import type { Transition, Variants } from "framer-motion";

export const EASE = [0.22, 1, 0.36, 1] as const; // soft, confident ease-out

export const spring: Transition = { type: "spring", stiffness: 300, damping: 26 };

// Card / panel entrance: fade + slide up, staggered via `custom` index.
export const panelIn: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: (i = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: EASE, delay: i * 0.06 },
  }),
};

export const fade: Variants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { duration: 0.4, ease: EASE } },
};

// Stagger container for groups of cards.
export const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06 } },
};

export const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
};

// Reusable hover-lift for interactive cards.
export const hoverLift = {
  whileHover: { y: -3, scale: 1.015, transition: { duration: 0.2, ease: EASE } },
  whileTap: { scale: 0.99 },
};

// Button press feedback: press down, spring back.
export const pressable = {
  whileHover: { scale: 1.02 },
  whileTap: { scale: 0.96 },
  transition: spring,
};

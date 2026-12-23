import { useRef } from "react";
import { motion, useInView } from "framer-motion";
import { EASE } from "../../lib/motion";

/** Horizontal bar that grows from zero the first time it scrolls into view. */
export default function Bar({ share, color, delay = 0 }: { share: number; color: string; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true, amount: 0.5 });
  return (
    <span ref={ref} className="block h-2 overflow-hidden rounded-full bg-white/[0.06]">
      <motion.span
        className="block h-full origin-left rounded-full"
        style={{ background: color }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: seen ? share : 0 }}
        transition={{ duration: 0.8, ease: EASE, delay }}
      />
    </span>
  );
}

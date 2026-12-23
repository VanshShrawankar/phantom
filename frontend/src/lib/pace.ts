import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";

// Without an AI model a whole run can arrive in a second or two. These hooks
// reveal real events at a readable pace. They never invent or reorder anything,
// and people who prefer reduced motion see everything immediately.

/** Counts up towards `total`, one item every `ms`. Drops back at once on reset. */
export function usePaced(total: number, ms = 220): number {
  const reduced = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n > total) setN(total);
    if (n >= total) return;
    const t = setTimeout(() => setN(n + 1), n === 0 ? 80 : ms);
    return () => clearTimeout(t);
  }, [n, total, ms]);
  return reduced ? total : Math.min(n, total);
}

/**
 * How many of `total` characters to show. Text already there on arrival is shown
 * in full; new text is typed out, speeding up when there's a backlog.
 */
export function useTyped(total: number): number {
  const reduced = useReducedMotion();
  const shown = useRef(total);
  const [n, setN] = useState(total);
  useEffect(() => {
    if (reduced || total < shown.current) {
      shown.current = total;
      setN(total);
      return;
    }
    let frame = 0;
    const tick = () => {
      const gap = total - shown.current;
      if (gap <= 0) return;
      shown.current += Math.min(gap, Math.max(2, Math.ceil(gap / 40)));
      setN(shown.current);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [total, reduced]);
  return Math.min(n, total);
}

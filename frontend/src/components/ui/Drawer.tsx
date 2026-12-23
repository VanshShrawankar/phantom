import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { EASE } from "../../lib/motion";
import Icon from "./Icon";

/** Slide-in detail panel. Closes on Escape or backdrop click; keeps focus inside. */
export default function Drawer({
  open,
  onClose,
  label,
  side = "right",
  children,
}: {
  open: boolean;
  onClose: () => void;
  label: string;
  side?: "left" | "right";
  children: React.ReactNode;
}) {
  return createPortal(
    <AnimatePresence>
      {open && (
        <DrawerBody key="drawer" onClose={onClose} label={label} side={side}>
          {children}
        </DrawerBody>
      )}
    </AnimatePresence>,
    document.body
  );
}

function DrawerBody({
  onClose,
  label,
  side,
  children,
}: {
  onClose: () => void;
  label: string;
  side: "left" | "right";
  children: React.ReactNode;
}) {
  const offscreen = side === "right" ? "100%" : "-100%";
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close.current();
      if (e.key !== "Tab" || !panel.current) return;
      const items = panel.current.querySelectorAll<HTMLElement>(
        "a[href], button:not(:disabled), input, select, textarea"
      );
      const first = items[0];
      const last = items[items.length - 1];
      const at = document.activeElement;
      if (e.shiftKey && (at === first || at === panel.current)) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && at === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      before?.focus?.();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.3, ease: EASE }}
        onClick={onClose}
        className="absolute inset-0 bg-canvas/75"
      />
      <motion.div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        initial={{ x: offscreen }}
        animate={{ x: 0 }}
        exit={{ x: offscreen }}
        transition={{ duration: 0.45, ease: EASE }}
        className={`absolute inset-y-0 overflow-y-auto border-line bg-raised shadow-pop outline-none ${
          side === "right" ? "right-0 w-full max-w-[560px] border-l px-6 pb-12 pt-6 sm:px-9" : "left-0 w-[280px] border-r p-5"
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={`z-10 rounded-xl border border-line bg-white/[0.07] p-2.5 text-ink-soft hover:text-ink ${
            side === "right" ? "relative float-right -mr-2" : "absolute right-4 top-5"
          }`}
        >
          <Icon name="close" />
        </button>
        {children}
      </motion.div>
    </div>
  );
}

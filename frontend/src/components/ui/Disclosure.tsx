import { useId, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { EASE } from "../../lib/motion";
import Icon from "./Icon";

/** Expandable section: technical detail stays out of the way until asked for. */
export default function Disclosure({
  title,
  hint,
  children,
  defaultOpen = false,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="border-b border-line last:border-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-4 py-[18px] text-left"
      >
        <span className="font-medium">{title}</span>
        {hint && <span className="ml-auto text-right text-[15px] text-ink-soft">{hint}</span>}
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.3, ease: EASE }}
          className={`text-ink-soft ${hint ? "" : "ml-auto"}`}
        >
          <Icon name="chevron" />
        </motion.span>
      </button>
      <div id={id} className="overflow-hidden">
        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
              transition={{ duration: 0.3, ease: EASE }}
              className="pb-6"
            >
              {children}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

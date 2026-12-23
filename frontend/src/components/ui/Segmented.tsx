import { useId } from "react";
import { motion } from "framer-motion";
import { spring } from "../../lib/motion";

/** Segmented control: one highlight that glides between options. */
export default function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled = false,
}: {
  options: { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div
      role="group"
      aria-label={label}
      className={`no-scrollbar inline-flex max-w-full overflow-x-auto rounded-control border border-line bg-black/30 p-1 ${disabled ? "opacity-50" : ""}`}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          disabled={disabled}
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={`relative shrink-0 rounded-[10px] px-4 py-1.5 text-[15px] font-medium focus-visible:outline-offset-[-2px] ${
            value === o.id ? "text-ink" : "text-ink-soft hover:text-ink"
          }`}
        >
          {value === o.id && (
            <motion.span
              layoutId={id}
              transition={spring}
              className="absolute inset-0 rounded-[10px] border border-accent/40 bg-accent/20 shadow-[0_0_20px_-6px_rgba(139,92,246,0.7)]"
            />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

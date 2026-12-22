import { motion } from "framer-motion";
import { panelIn } from "../lib/motion";

export function Panel({
  title,
  subtitle,
  children,
  index = 0,
  className = "",
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  index?: number;
  className?: string;
}) {
  return (
    <motion.section
      custom={index}
      variants={panelIn}
      initial="hidden"
      animate="show"
      className={`panel p-5 ${className}`}
    >
      {title && (
        <div className="mb-4">
          <h2 className="font-mono text-sm uppercase tracking-[0.18em] text-ink">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-xs text-ink-muted">{subtitle}</p>
          )}
        </div>
      )}
      {children}
    </motion.section>
  );
}

export function Stat({
  label,
  value,
  accent = "cyan",
}: {
  label: string;
  value: string;
  accent?: "cyan" | "green" | "danger" | "muted";
}) {
  const color = {
    cyan: "text-cyan-neon",
    green: "text-green-neon",
    danger: "text-danger",
    muted: "text-ink",
  }[accent];
  return (
    <div className="panel p-4">
      <div className="text-[10px] uppercase tracking-[0.18em] text-ink-muted">
        {label}
      </div>
      <div className={`mt-2 font-mono text-2xl font-semibold ${color}`}>
        {value}
      </div>
    </div>
  );
}

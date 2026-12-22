import { motion } from "framer-motion";
import { panelIn, hoverLift } from "../lib/motion";

export function Panel({
  title,
  subtitle,
  children,
  index = 0,
  className = "",
  interactive = false,
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  index?: number;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <motion.section
      custom={index}
      variants={panelIn}
      initial="hidden"
      animate="show"
      {...(interactive ? hoverLift : {})}
      className={`panel ${interactive ? "panel-hover" : ""} p-5 ${className}`}
    >
      {title && (
        <div className="mb-4">
          <h2 className="font-mono text-sm uppercase tracking-[0.18em] text-ink">
            {title}
          </h2>
          {subtitle && <p className="mt-1 text-xs text-ink-muted">{subtitle}</p>}
        </div>
      )}
      {children}
    </motion.section>
  );
}

const ACCENTS = {
  cyan: { text: "text-cyan-neon", bar: "#22d3ee" },
  green: { text: "text-green-neon", bar: "#00ff9c" },
  danger: { text: "text-danger", bar: "#ff3b4e" },
  amber: { text: "text-amber", bar: "#f5a623" },
  muted: { text: "text-ink", bar: "#8b949e" },
} as const;

export function Stat({
  label,
  value,
  accent = "cyan",
  index = 0,
}: {
  label: string;
  value: string;
  accent?: keyof typeof ACCENTS;
  index?: number;
}) {
  const a = ACCENTS[accent];
  return (
    <motion.div
      custom={index}
      variants={panelIn}
      initial="hidden"
      animate="show"
      {...hoverLift}
      className="panel panel-hover relative overflow-hidden p-4"
    >
      <span
        className="absolute left-0 top-0 h-full w-[3px]"
        style={{ background: a.bar, boxShadow: `0 0 16px ${a.bar}` }}
      />
      <div className="pl-1.5 text-[10px] uppercase tracking-[0.18em] text-ink-muted">
        {label}
      </div>
      <div className={`mt-2 pl-1.5 font-mono text-2xl font-semibold ${a.text}`}>
        {value}
      </div>
    </motion.div>
  );
}

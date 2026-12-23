import { motion } from "framer-motion";
import { hoverLift, rise, stagger } from "../../lib/motion";
import Icon, { type IconName } from "./Icon";

interface CardProps {
  title?: string;
  subtitle?: string;
  className?: string;
  children: React.ReactNode;
}

/** Entrance is inherited from the nearest <Group> or <Page>. */
export function Card({ title, subtitle, className = "", children }: CardProps) {
  return (
    <motion.section variants={rise} className={`card p-6 sm:p-7 ${className}`}>
      {title && <h2 className="text-heading">{title}</h2>}
      {subtitle && <p className="mt-1 text-[15px] text-ink-soft">{subtitle}</p>}
      {title ? <div className="mt-5">{children}</div> : children}
    </motion.section>
  );
}

export function CardButton({
  onClick,
  className = "",
  children,
}: {
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      variants={rise}
      {...hoverLift}
      onClick={onClick}
      className={`card card-hover group p-6 text-left ${className}`}
    >
      {children}
    </motion.button>
  );
}

/** Staggers the entrance of the cards inside it. */
export function Group({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return (
    <motion.div variants={stagger} initial="hidden" animate="show" className={className}>
      {children}
    </motion.div>
  );
}

export function PageHeader({
  title,
  blurb,
  action,
}: {
  title: string;
  blurb: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-10 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
      <div>
        <h1 className="text-title">{title}</h1>
        <p className="mt-3 max-w-xl text-[17px] leading-relaxed text-ink-soft">{blurb}</p>
      </div>
      {action}
    </div>
  );
}

export function Metric({ label, value, color }: { label: string; value: React.ReactNode; color?: string }) {
  return (
    <motion.div variants={rise} className="card p-6">
      <div className="flex items-center gap-2 text-[15px] text-ink-soft">
        {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
        {label}
      </div>
      <div className="mt-3 text-[2.25rem] font-semibold leading-none tracking-[-0.035em]">{value}</div>
    </motion.div>
  );
}

export function Empty({
  title,
  icon = "target",
  children,
  action,
}: {
  title: string;
  icon?: IconName;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      variants={rise}
      initial="hidden"
      animate="show"
      className="card flex flex-col items-center px-6 py-20 text-center"
    >
      <IconTile icon={icon} className="mb-6 h-14 w-14" />
      <h2 className="text-heading">{title}</h2>
      <p className="mt-2 max-w-md text-[15px] text-ink-soft">{children}</p>
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  );
}

/** Rounded, softly glowing holder for an icon. */
export function IconTile({ icon, className = "h-11 w-11" }: { icon: IconName; className?: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-control border border-accent/30 bg-accent/[0.12] text-accent-soft ${className}`}
    >
      <Icon name={icon} className="h-5 w-5" />
    </span>
  );
}

/** Label / value line for detail lists. */
export function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-b border-line py-2.5 text-[15px] last:border-0">
      <span className="text-ink-soft">{label}</span>
      <span className="min-w-0 break-words text-right">{children}</span>
    </div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-4 text-[15px] text-crit">
      {children}
    </p>
  );
}

import { SEV, toSeverity } from "../../lib/severity";
import { palette } from "../../theme/palette";

export function Badge({ color = palette.inkSoft, children }: { color?: string; children: React.ReactNode }) {
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[13px] font-medium text-ink"
      style={{ background: `${color}1F`, borderColor: `${color}47` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: string | null }) {
  const s = SEV[toSeverity(severity)];
  return <Badge color={s.color}>{s.label}</Badge>;
}

export function Pulse({ color, live = false }: { color: string; live?: boolean }) {
  return (
    <span className="relative flex h-2 w-2 shrink-0">
      {live && <span className="pulse-ring absolute inset-0 rounded-full" style={{ background: color }} />}
      <span className="relative h-2 w-2 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />
    </span>
  );
}

/** Colour key shown next to a graph or chart. */
export function Legend({ items, className = "" }: { items: (readonly [string, string])[]; className?: string }) {
  return (
    <div className={`flex flex-wrap gap-x-5 gap-y-2 text-[14px] text-ink-soft ${className}`}>
      {items.map(([label, color]) => (
        <span key={label} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: color }} />
          {label}
        </span>
      ))}
    </div>
  );
}

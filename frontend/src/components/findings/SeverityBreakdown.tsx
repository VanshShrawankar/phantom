import type { Finding } from "../../lib/run";
import { countBySeverity, SEV, SEVERITIES } from "../../lib/severity";
import Bar from "../ui/Bar";

/** One line per severity, with a bar showing its share of the largest group. */
export default function SeverityBreakdown({ findings, checked }: { findings: Finding[]; checked: boolean }) {
  const counts = countBySeverity(findings);
  const max = Math.max(1, ...Object.values(counts));
  return (
    <ul className="space-y-[18px]">
      {SEVERITIES.map((s, i) => (
        <li key={s} className="grid grid-cols-[88px_1fr_32px] items-center gap-4 text-[15px]">
          <span className="flex items-center gap-2.5">
            <span className="h-2 w-2 rounded-full" style={{ background: SEV[s].color }} />
            {SEV[s].label}
          </span>
          <Bar share={counts[s] / max} color={SEV[s].color} delay={i * 0.07} />
          <span className={`text-right text-[17px] font-semibold tabular-nums ${counts[s] ? "" : "text-ink-soft"}`}>
            {checked ? counts[s] : "–"}
          </span>
        </li>
      ))}
    </ul>
  );
}

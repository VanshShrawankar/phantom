import { palette } from "../theme/palette";
import type { Finding } from "./run";

export type Severity = "critical" | "high" | "medium" | "low" | "info";

export const SEVERITIES: Severity[] = ["critical", "high", "medium", "low", "info"];

export const SEV: Record<Severity, { label: string; color: string }> = {
  critical: { label: "Critical", color: palette.crit },
  high: { label: "High", color: palette.high },
  medium: { label: "Medium", color: palette.warn },
  low: { label: "Low", color: palette.aqua },
  info: { label: "Info", color: palette.inkSoft },
};

export function toSeverity(raw: string | null | undefined): Severity {
  const s = (raw ?? "").toLowerCase();
  return s in SEV ? (s as Severity) : "info";
}

export function countBySeverity(findings: Finding[]): Record<Severity, number> {
  const out: Record<Severity, number> = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
  findings.forEach((f) => out[toSeverity(f.severity)]++);
  return out;
}

export function bySeverity(findings: Finding[]): Finding[] {
  const rank = (f: Finding) => SEVERITIES.indexOf(toSeverity(f.severity));
  return [...findings].sort((a, b) => rank(a) - rank(b));
}

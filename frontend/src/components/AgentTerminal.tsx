import { useEffect, useRef } from "react";
import type { TermLine } from "../lib/run";

const COLOR: Record<TermLine["kind"], string> = {
  thought: "text-ink",
  command: "text-cyan-neon",
  observation: "text-green-neon",
  system: "text-ink-muted",
};

export default function AgentTerminal({
  lines,
  live,
}: {
  lines: TermLine[];
  live: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: "smooth" });
  }, [lines]);

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center gap-2 border-b border-line pb-2">
        <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-sev-medium/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-green-neon/70" />
        <span className="ml-2 font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
          agent brain
        </span>
        {live && (
          <span className="ml-auto flex items-center gap-1 font-mono text-[10px] text-green-neon">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-neon" />
            streaming
          </span>
        )}
      </div>
      <div ref={ref} className="flex-1 space-y-1 overflow-auto pr-2 font-mono text-[12px] leading-relaxed">
        {lines.length === 0 && (
          <div className="text-ink-muted">awaiting run…</div>
        )}
        {lines.map((l, i) => {
          const isLast = i === lines.length - 1;
          const color = l.kind === "observation" && l.ok === false ? "text-danger" : COLOR[l.kind];
          return (
            <div key={i} className={`whitespace-pre-wrap break-words ${color}`}>
              {l.kind === "thought" && <span className="text-ink-muted">» </span>}
              {l.text}
              {live && isLast && l.kind === "thought" && (
                <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-green-neon align-middle" />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

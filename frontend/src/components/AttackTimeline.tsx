import type { PlanStep, GraphNode } from "../lib/run";

export default function AttackTimeline({
  plan,
  nodes,
  activeStep,
}: {
  plan: PlanStep[];
  nodes: GraphNode[];
  activeStep?: string;
}) {
  const statusOf = (id: string) => nodes.find((n) => n.id === id)?.status;

  return (
    <div className="flex items-stretch gap-2 overflow-x-auto">
      {plan.length === 0 && (
        <div className="py-4 font-mono text-xs text-ink-muted">
          timeline populates when the agent plans its steps…
        </div>
      )}
      {plan.map((s, i) => {
        const st = statusOf(s.id);
        const active = activeStep === s.id || st === "active";
        const done = st === "done";
        const failed = st === "failed";
        const color = failed
          ? "border-danger text-danger"
          : done
            ? "border-green-neon/50 text-green-neon"
            : active
              ? "border-cyan-neon text-cyan-neon shadow-glow"
              : "border-line text-ink-muted";
        return (
          <div key={s.id} className="flex items-center">
            <div className={`min-w-[150px] rounded-lg border bg-black/30 p-2.5 ${color}`}>
              <div className="font-mono text-[9px] uppercase tracking-wider opacity-70">
                {s.technique} · {s.phase}
              </div>
              <div className="mt-1 text-xs font-medium text-ink">{s.title}</div>
              <div className="mt-1 font-mono text-[10px]">
                {failed ? "failed" : done ? "complete" : active ? "running…" : "queued"}
              </div>
            </div>
            {i < plan.length - 1 && (
              <div className="mx-1 h-px w-5 bg-line" />
            )}
          </div>
        );
      })}
    </div>
  );
}

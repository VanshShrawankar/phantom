import type { RunState } from "./run";

export type StageStatus = "waiting" | "active" | "done" | "failed" | "skipped";

export interface Stage {
  id: string;
  label: string;
  blurb: string;
  status: StageStatus;
}

const DEFS = [
  { id: "recon", label: "Recon", blurb: "Look around", phases: ["recon"] },
  { id: "analysis", label: "Analysis", blurb: "Find weaknesses", phases: ["weakness"] },
  { id: "exploit", label: "Exploitation", blurb: "Prove they're real", phases: ["exploit", "escalation"] },
];

export const stepStatus = (run: RunState, id: string): StageStatus => {
  const s = run.nodes.find((n) => n.id === id)?.status;
  if (s === "done" || s === "failed") return s;
  // A step cut short by an error never finishes, so don't leave it spinning.
  if (s === "active") return run.status === "running" ? "active" : "failed";
  return "waiting";
};

/** Groups the agent's plan into the four stages people actually think in. */
export function getStages(run: RunState): Stage[] {
  const stages: Stage[] = DEFS.map(({ phases, ...d }) => {
    const steps = run.plan.filter((p) => phases.includes(p.phase)).map((p) => stepStatus(run, p.id));
    let status: StageStatus = "waiting";
    if (run.plan.length > 0 && steps.length === 0) status = "skipped";
    else if (steps.includes("active")) status = "active";
    else if (steps.length > 0 && steps.every((s) => s === "failed")) status = "failed";
    else if (steps.length > 0 && steps.every((s) => s === "done" || s === "failed")) status = "done";
    else if (run.status === "running" && steps.some((s) => s !== "waiting")) status = "active";
    return { ...d, status };
  });
  return [
    ...stages,
    { id: "report", label: "Report", blurb: "Get the PDF", status: run.status === "completed" ? "done" : "waiting" },
  ];
}

export function getProgress(run: RunState): number {
  if (run.status === "completed") return 1;
  if (run.plan.length === 0) return 0;
  const finished = run.plan.filter((p) => ["done", "failed"].includes(stepStatus(run, p.id))).length;
  return finished / run.plan.length;
}

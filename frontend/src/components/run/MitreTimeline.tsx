import { motion } from "framer-motion";
import { EASE } from "../../lib/motion";
import { usePaced } from "../../lib/pace";
import type { RunState } from "../../lib/run";
import { stepStatus, type StageStatus } from "../../lib/stages";
import { palette } from "../../theme/palette";
import Icon from "../ui/Icon";

const LABEL: Record<StageStatus, string> = {
  waiting: "Waiting",
  active: "In progress",
  done: "Done",
  failed: "Didn't succeed",
  skipped: "Skipped",
};

/** Each step of the plan with its MITRE ATT&CK technique, filling top to bottom. */
export default function MitreTimeline({ run, live }: { run: RunState; live: boolean }) {
  const finished = run.plan.filter((p) => ["done", "failed"].includes(stepStatus(run, p.id))).length;
  const shown = usePaced(finished, 280);

  if (run.plan.length === 0) return <p className="text-[15px] text-ink-soft">This fills in once a scan starts.</p>;
  return (
    <ol>
      {run.plan.map((s, i) => {
        const real = stepStatus(run, s.id);
        const status = real !== "active" && i >= shown ? "waiting" : real;
        const complete = status === "done" || status === "failed";
        const technique = run.nodes.find((n) => n.id === s.id)?.technique ?? s.technique;
        const [id, ...name] = technique.split(" ");
        return (
          <li key={s.id} className="relative flex gap-4 pb-6 last:pb-0">
            {i < run.plan.length - 1 && (
              <span className="absolute bottom-0 left-[13px] top-7 w-0.5 bg-white/[0.08]">
                <motion.span
                  className="block h-full origin-top bg-gradient-to-b from-accent to-iris"
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: complete ? 1 : 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                />
              </span>
            )}
            <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-raised text-[12px] tabular-nums text-ink-soft">
              {status === "active" && live && (
                <span className="pulse-ring absolute inset-0 rounded-full bg-accent/60 [--pulse-to:1.9]" />
              )}
              <motion.span
                className="absolute -inset-px flex items-center justify-center rounded-full text-canvas"
                style={{
                  background: status === "active" ? (run.paused ? palette.warn : palette.accent) : status === "failed" ? palette.inkSoft : palette.ok,
                }}
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: status === "waiting" ? 0 : 1, scale: status === "waiting" ? 0.5 : 1 }}
                transition={{ duration: 0.35, ease: EASE }}
              >
                {complete && <Icon name={status === "done" ? "check" : "close"} className="h-3.5 w-3.5 [stroke-width:3]" />}
              </motion.span>
              {status === "waiting" && i + 1}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className={`text-[15px] font-medium leading-snug ${status === "waiting" ? "text-ink-soft" : ""}`}>{s.title}</div>
              <div className="mt-1 text-[14px] text-ink-soft">
                <span className="font-mono text-[13px] text-accent-soft">{id}</span> {name.join(" ")}
              </div>
            </div>
            <span className="pt-0.5 text-[13px] text-ink-soft">{status === "active" && run.paused ? "Paused" : LABEL[status]}</span>
          </li>
        );
      })}
    </ol>
  );
}

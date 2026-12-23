import { motion } from "framer-motion";
import { EASE } from "../../lib/motion";
import { usePaced } from "../../lib/pace";
import type { RunState } from "../../lib/run";
import { getProgress, getStages, type Stage } from "../../lib/stages";
import { palette } from "../../theme/palette";
import { Pulse } from "../ui/Badge";
import Icon from "../ui/Icon";

function note(s: Stage, paused?: boolean): string {
  switch (s.status) {
    case "active":
      return paused ? "Paused" : "In progress";
    case "done":
      return s.id === "report" ? "Ready" : "Done";
    case "failed":
      return "Didn't succeed";
    case "skipped":
      return "Not in this scan";
    default:
      return s.blurb;
  }
}

/** Recon, Analysis, Exploitation, Report: where the assessment is right now. */
export default function StageTrack({ run }: { run: RunState }) {
  const stages = getStages(run);
  const settled = stages.filter((s) => s.status !== "waiting").length;
  const shown = usePaced(settled, 160);

  return (
    <div>
      <div
        role="progressbar"
        aria-label="Assessment progress"
        aria-valuenow={Math.round(getProgress(run) * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
      />
      <ol className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4">
        {stages.map((s, i) => {
          const active = s.status === "active";
          const filled = i < shown && (s.status === "done" || s.status === "failed" || active);
          return (
            <li key={s.id} className={s.status === "skipped" ? "opacity-60" : ""}>
              <div className="h-1 overflow-hidden rounded-full bg-white/[0.08]">
                <motion.div
                  className={`h-full origin-left rounded-full ${active && !run.paused ? "shimmer" : ""}`}
                  style={{
                    background:
                      s.status === "failed" ? palette.crit : `linear-gradient(90deg, ${palette.accent}, ${palette.iris})`,
                  }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: filled ? (active ? 0.5 : 1) : 0 }}
                  transition={{ duration: 0.7, ease: EASE }}
                />
              </div>
              <div className="mt-4 flex items-center gap-2.5 font-medium">
                {s.status === "done" ? (
                  <Icon name="check" className="h-4 w-4 text-ok" />
                ) : s.status === "failed" ? (
                  <Icon name="close" className="h-4 w-4 text-crit" />
                ) : (
                  <span className="flex w-4 justify-center">
                    <Pulse color={active ? (run.paused ? palette.warn : palette.accent) : palette.idle} live={active && !run.paused} />
                  </span>
                )}
                {s.label}
              </div>
              <div className="mt-0.5 pl-[26px] text-[14px] text-ink-soft">{note(s, run.paused)}</div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

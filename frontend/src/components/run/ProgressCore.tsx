import type { RunState } from "../../lib/run";
import { getProgress } from "../../lib/stages";
import { palette } from "../../theme/palette";
import Logo from "../ui/Logo";

const TICKS = 60;

/** The hero dial: 60 ticks that light up as the plan completes. */
export default function ProgressCore({ run, active }: { run: RunState; active: boolean }) {
  const progress = getProgress(run);
  const lit = Math.round(progress * TICKS);
  const percent = Math.round(progress * 100);
  const color = run.status === "error" || run.status === "refused" ? palette.crit : palette.accent;

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[280px]" aria-hidden="true">
      <div
        className={`absolute -inset-6 rounded-full ${active ? "breathe" : "opacity-60"}`}
        style={{ background: `radial-gradient(closest-side, ${color}4D, transparent)` }}
      />
      {active && (
        <div
          className="sweep absolute inset-[13%] rounded-full"
          style={{ background: `conic-gradient(from 0deg, transparent 62%, ${palette.accent}73)` }}
        />
      )}
      <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full">
        {Array.from({ length: TICKS }, (_, i) => (
          <g key={i} transform={`rotate(${(i / TICKS) * 360} 100 100)`} strokeWidth={2.6} strokeLinecap="round">
            <line x1={100} x2={100} y1={6} y2={16} stroke="rgba(255,255,255,0.1)" />
            <line
              x1={100}
              x2={100}
              y1={6}
              y2={16}
              stroke={color === palette.crit ? color : i < TICKS / 2 ? palette.accent : palette.iris}
              style={{ opacity: i < lit ? 1 : 0, transition: "opacity 0.5s var(--ease)", transitionDelay: `${(i % 12) * 25}ms` }}
            />
          </g>
        ))}
      </svg>
      <div className="absolute inset-[15%] flex flex-col items-center justify-center rounded-full border border-line bg-surface/85 shadow-card">
        {run.status === "idle" ? (
          <Logo className="h-16 w-16" />
        ) : (
          <>
            <span className="text-[3.25rem] font-semibold leading-none tracking-[-0.05em] tabular-nums">
              {percent}
              <span className="text-[1.5rem] text-ink-soft">%</span>
            </span>
            <span className="mt-2 text-[14px] text-ink-soft">complete</span>
          </>
        )}
      </div>
    </div>
  );
}

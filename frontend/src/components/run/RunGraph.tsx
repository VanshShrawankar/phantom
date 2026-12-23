import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { EASE, spring } from "../../lib/motion";
import { usePaced } from "../../lib/pace";
import type { GraphEdge, GraphNode } from "../../lib/run";
import { SEV, SEVERITIES, toSeverity } from "../../lib/severity";
import { palette } from "../../theme/palette";
import Icon, { type IconName } from "../ui/Icon";

const KIND: Record<string, { color: string; icon: IconName }> = {
  target: { color: palette.ink, icon: "target" },
  recon: { color: palette.warn, icon: "search" },
  weakness: { color: palette.aqua, icon: "bug" },
  exploit: { color: palette.crit, icon: "bolt" },
  escalation: { color: palette.crit, icon: "key" },
};

const MAX_FINDINGS = 3; // per step; the rest are one click away

/**
 * The agent's steps run left to right and build one at a time. What each step
 * uncovered hangs underneath it, so labels never collide.
 */
export default function RunGraph({
  nodes,
  edges,
  live,
  onFinding,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
  live: boolean;
  onFinding: (id: string) => void;
}) {
  // Finding nodes are the ones that carry a severity.
  const steps = nodes.filter((n) => !n.severity);
  const shown = usePaced(steps.length, 260);
  const scroller = useRef<HTMLDivElement>(null);

  // On narrow screens, keep the newest step in view while a run is going.
  useEffect(() => {
    if (live) scroller.current?.scrollTo({ left: scroller.current.scrollWidth, behavior: "smooth" });
  }, [shown, live]);

  return (
    <div ref={scroller} className="-mx-2 -mt-3 overflow-x-auto px-2 pb-2 pt-7">
      <ol aria-label="Attack path" className="flex">
        {steps.map((n, i) => {
          const { color, icon } = KIND[n.kind] ?? KIND.recon;
          const active = n.status === "active";
          const failed = n.status === "failed";
          const tone = active ? palette.accent : failed ? palette.inkSoft : color;
          const linked = i > 0 && edges.some((e) => e.source === steps[i - 1].id && e.target === n.id);
          const found = nodes
            .filter((f) => f.severity && edges.some((e) => e.source === n.id && e.target === f.id))
            .sort((a, b) => SEVERITIES.indexOf(toSeverity(a.severity)) - SEVERITIES.indexOf(toSeverity(b.severity)));
          const visible = i < shown;
          return (
            // Columns are laid out from the start so nothing shifts as they appear.
            <li key={n.id} aria-hidden={!visible} className="relative min-w-[132px] flex-1 px-1.5">
              {linked && (
                <motion.span
                  className="absolute left-[calc(-50%+34px)] right-[calc(50%+34px)] top-[27px] h-0.5 origin-left rounded-full bg-gradient-to-r from-accent/80 to-iris/60"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: visible ? 1 : 0 }}
                  transition={{ duration: 0.4, ease: EASE }}
                />
              )}
              <motion.div
                className="flex min-h-[132px] flex-col items-center text-center"
                initial={{ opacity: 0, scale: 0.7 }}
                animate={visible ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }}
                transition={{ ...spring, delay: linked ? 0.16 : 0 }}
              >
                <span className="relative h-14 w-14">
                  {active && live && (
                    <>
                      <span className="pulse-ring absolute inset-0 rounded-card bg-accent/60 [--pulse-to:1.7]" />
                      <span className="breathe absolute -inset-5 rounded-full bg-[radial-gradient(closest-side,rgba(139,92,246,0.6),transparent)]" />
                    </>
                  )}
                  <span
                    className="relative flex h-full w-full items-center justify-center rounded-card border bg-raised"
                    style={{
                      color: tone,
                      borderColor: `${tone}80`,
                      boxShadow: failed ? undefined : `0 0 28px -8px ${tone}, inset 0 0 18px -8px ${tone}`,
                    }}
                  >
                    <Icon name={icon} className="h-6 w-6" />
                  </span>
                  {!active && n.kind !== "target" && (
                    <span
                      className={`absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface text-canvas ${
                        failed ? "bg-ink-soft" : "bg-ok"
                      }`}
                    >
                      <Icon name={failed ? "close" : "check"} className="h-3 w-3 [stroke-width:3.5]" />
                    </span>
                  )}
                </span>
                <span className="mt-4 text-[14px] font-medium leading-snug">{n.label}</span>
                {(active || failed) && (
                  <span className="mt-1 text-[13px] text-ink-soft">{failed ? "Didn't succeed" : live ? "Happening now" : "Paused"}</span>
                )}
              </motion.div>

              {visible && found.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {found.slice(0, MAX_FINDINGS).map((f, k) => {
                    const sev = SEV[toSeverity(f.severity)];
                    return (
                      <motion.li
                        key={f.id}
                        initial={{ opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4, ease: EASE, delay: 0.3 + k * 0.09 }}
                      >
                        <button
                          type="button"
                          onClick={() => onFinding(f.id)}
                          className="card-hover relative w-full rounded-xl border bg-raised px-3 py-2.5 text-left"
                          style={{ borderColor: `${sev.color}40` }}
                        >
                          <span className="flex items-center gap-1.5 text-[12px] text-ink-soft">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: sev.color }} />
                            {sev.label}
                          </span>
                          <span className="mt-0.5 block break-words text-[13px] leading-snug">{f.label}</span>
                        </button>
                      </motion.li>
                    );
                  })}
                  {found.length > MAX_FINDINGS && (
                    <li>
                      <Link to="/findings" className="link block py-1 text-center text-[13px]">
                        {found.length - MAX_FINDINGS} more
                      </Link>
                    </li>
                  )}
                </ul>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

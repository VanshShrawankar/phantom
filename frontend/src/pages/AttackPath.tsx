import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import DomainRecon from "../components/recon/DomainRecon";
import RunDetails from "../components/run/RunDetails";
import RunGraph from "../components/run/RunGraph";
import ScanControl from "../components/run/ScanControl";
import StageTrack from "../components/run/StageTrack";
import { Legend, Pulse } from "../components/ui/Badge";
import { Card, Group, IconTile, PageHeader } from "../components/ui/Card";
import Segmented from "../components/ui/Segmented";
import { EASE } from "../lib/motion";
import { useRecon } from "../lib/useRecon";
import { targetLabel } from "../lib/targets";
import { useRun } from "../state/RunProvider";
import { palette } from "../theme/palette";

const VIEWS = [
  { id: "path", label: "Attack path" },
  { id: "domain", label: "Domain recon" },
];

const LEGEND = [
  ["Recon", palette.warn],
  ["Weakness check", palette.aqua],
  ["Exploit", palette.crit],
  ["Happening now", palette.accent],
] as const;

export default function AttackPath() {
  const [params, setParams] = useSearchParams();
  const view = params.get("view") === "domain" ? "domain" : "path";
  const recon = useRecon(); // lives here so results survive switching tabs

  return (
    <>
      <PageHeader
        title="Recon & Attack Path"
        blurb={
          view === "path"
            ? "Follow Phantom step by step as it tests your lab target."
            : "See what's publicly known about a domain. This only reads public sources; it never attacks."
        }
        action={
          <Segmented
            label="View"
            options={VIEWS}
            value={view}
            onChange={(v) => setParams(v === "domain" ? { view: v } : {}, { replace: true })}
          />
        }
      />
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={view}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ duration: 0.35, ease: EASE }}
        >
          {view === "path" ? <PathView /> : <DomainRecon {...recon} />}
        </motion.div>
      </AnimatePresence>
    </>
  );
}

function PathView() {
  const { run, live, paused, target, llm, openFinding } = useRun();
  // The backend shortens graph labels, so use each finding's full title instead.
  const nodes = run.nodes.map((n) => ({ ...n, label: run.findings.find((f) => f.id === n.id)?.title ?? n.label }));
  const step = run.plan.find((p) => p.id === run.activeStep);
  const caption = live
    ? paused
      ? "Paused"
      : step?.title ?? "Planning the steps"
    : run.status === "refused" || run.status === "error"
      ? run.summary
      : null;

  return (
    <Group className="space-y-5">
      <Card className="space-y-8">
        <ScanControl />
        <StageTrack run={run} />
      </Card>

      <Card>
        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <h2 className="text-heading">{targetLabel(target)}</h2>
          {caption && (
            <span aria-live="polite" className="flex items-center gap-2.5 text-[15px] text-ink-soft">
              <Pulse color={live ? (paused ? palette.warn : palette.accent) : palette.crit} live={live && !paused} />
              {caption}
            </span>
          )}
          <Legend className="sm:ml-auto" items={[...LEGEND]} />
        </div>
        {run.nodes.length === 0 ? (
          <div className="flex flex-col items-center py-16 text-center text-ink-soft">
            <IconTile icon="path" className="mb-5 h-14 w-14" />
            Start a scan and the path draws itself here, one step at a time.
          </div>
        ) : (
          <>
            <RunGraph nodes={nodes} edges={run.edges} live={live && !paused} onFinding={openFinding} />
            {run.findings.length > 0 && (
              <p className="mt-4 text-[14px] text-ink-soft">
                Medium and more serious issues hang below the step that found them. Select one to see what it means.
              </p>
            )}
          </>
        )}
      </Card>

      <RunDetails
        run={run}
        live={live && !paused}
        model={llm ? (llm.backend === "offline" ? "No AI model running" : llm.model) : undefined}
      />
    </Group>
  );
}

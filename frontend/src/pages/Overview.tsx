import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import FindingCard from "../components/findings/FindingCard";
import SeverityBreakdown from "../components/findings/SeverityBreakdown";
import ProgressCore from "../components/run/ProgressCore";
import ScanControl from "../components/run/ScanControl";
import StageTrack from "../components/run/StageTrack";
import { Badge, Pulse } from "../components/ui/Badge";
import Button from "../components/ui/Button";
import { Card, Group, Row } from "../components/ui/Card";
import Disclosure from "../components/ui/Disclosure";
import Icon from "../components/ui/Icon";
import { api, type AuditEvent } from "../lib/api";
import type { RunState } from "../lib/run";
import { formatWhen } from "../lib/runs";
import { bySeverity, toSeverity } from "../lib/severity";
import { modeLabel, targetLabel } from "../lib/targets";
import { useRun } from "../state/RunProvider";
import { palette } from "../theme/palette";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function headline(run: RunState, target: string): string {
  const step = run.plan.find((p) => p.id === run.activeStep);
  switch (run.status) {
    case "running":
      return step ? step.title : "Getting started";
    case "completed":
      if (run.mode === "recon") return `${targetLabel(target)} is mapped`;
      return run.findings.length ? `Found ${plural(run.findings.length, "issue")}` : "No issues found";
    case "refused":
      return "This target is off limits";
    case "error":
      return "The scan stopped early";
    default:
      return `Ready to test ${targetLabel(target)}`;
  }
}

function eyebrow(run: RunState, paused: boolean): [string, string] {
  const mode = modeLabel(run.mode ?? "");
  if (run.status === "running") return paused ? ["Paused", palette.warn] : [`${mode} in progress`, palette.accent];
  if (run.status === "completed") return [`${mode} complete`, palette.ok];
  if (run.status === "refused") return ["Blocked by the scope lock", palette.crit];
  if (run.status === "error") return ["Something went wrong", palette.crit];
  return ["Ready", palette.inkSoft];
}

export default function Overview() {
  const { run, target, live, paused, history, health } = useRun();
  const [events, setEvents] = useState<AuditEvent[]>([]);
  useEffect(() => {
    api.audit(8).then((r) => setEvents(r.events)).catch(() => {});
  }, [run.status]);

  const [status, color] = eyebrow(run, paused);
  const top = bySeverity(run.findings).slice(0, 3);
  const checked = run.status !== "idle" && run.mode !== "recon";

  return (
    <Group className="space-y-5">
      <Card className="sm:!p-10">
        <div className="grid items-center gap-10 md:grid-cols-[1fr_minmax(200px,280px)] lg:gap-16">
          <div className="min-w-0">
            <div className="flex items-center gap-3 text-[15px] text-ink-soft">
              <Pulse color={color} live={live && !paused} />
              {status}
            </div>
            <h1 aria-live="polite" className="mb-9 mt-4 text-display">
              {headline(run, target)}
            </h1>
            {(run.status === "error" || run.status === "refused") && (
              <p className="-mt-4 mb-8 text-ink-soft">{run.summary}</p>
            )}
            <ScanControl />
          </div>
          <div className="hidden md:block">
            <ProgressCore run={run} active={live && !paused} />
          </div>
        </div>
        <div className="mt-10 border-t border-line pt-8">
          <StageTrack run={run} />
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <div className="mb-7 flex items-baseline justify-between gap-4">
            <h2 className="text-heading">What it found</h2>
            {run.findings.length > 0 && (
              <Link to="/findings" className="link text-[15px]">
                See all {run.findings.length}
              </Link>
            )}
          </div>
          <SeverityBreakdown findings={run.findings} checked={checked} />
          {run.findings.length === 0 && (
            <p className="mt-6 text-[15px] text-ink-soft">
              {!checked
                ? "Run a scan to check for weaknesses."
                : live
                  ? "Nothing yet. Issues appear here as Phantom finds them."
                  : "Nothing to report from this run."}
            </p>
          )}
        </Card>
        <NextStep />
      </div>

      {top.length > 0 && (
        <section className="pb-3 pt-7">
          <h2 className="mb-5 text-heading">Most important</h2>
          <Group className="grid gap-5 md:grid-cols-3">
            {top.map((f) => (
              <FindingCard key={f.id} finding={f} />
            ))}
          </Group>
        </section>
      )}

      <Card className="!py-2">
        <Disclosure title="Past runs" hint={history.length ? plural(history.length, "run") : "None yet"}>
          {history.length === 0 && <p className="text-[15px] text-ink-soft">Runs you start will be listed here.</p>}
          {history.slice(0, 6).map((r) => (
            <Row key={r.run_id} label={`${modeLabel(r.mode)} of ${targetLabel(r.target)}`}>
              <span className="text-ink-soft">
                {r.status !== "completed" && <span className="text-high">{r.status}, </span>}
                {formatWhen(r.created_at)}
              </span>
            </Row>
          ))}
          {history.length > 0 && (
            <Link to="/reports" className="mt-4 inline-block link text-[15px]">
              Download reports
            </Link>
          )}
        </Disclosure>
        <Disclosure title="Safety activity" hint={events.length ? `Last ${plural(events.length, "check")}` : undefined}>
          {events.length === 0 && <p className="text-[15px] text-ink-soft">No activity yet.</p>}
          {events.map((e, i) => (
            <Row key={i} label={e.action.replace(/_/g, " ")}>
              <span className="inline-flex flex-wrap items-center justify-end gap-3">
                <span className="font-mono text-[13px] text-ink-soft">{e.target}</span>
                <Badge color={e.decision === "allowed" ? palette.ok : palette.crit}>
                  {e.decision === "allowed" ? "Allowed" : "Blocked"}
                </Badge>
              </span>
            </Row>
          ))}
        </Disclosure>
        <Disclosure title="System" hint={health ? "Running" : health === null ? "Offline" : undefined}>
          <Row label="Version">{health?.version ?? "–"}</Row>
          <Row label="Scope lock">{health ? (health.scope_lock ? "On" : "Off") : "–"}</Row>
          <Row label="Blocked recently">{events.filter((e) => e.decision === "refused").length}</Row>
        </Disclosure>
      </Card>
    </Group>
  );
}

/** Answers "what should I do now?" with one suggestion and one button. */
function NextStep() {
  const { run, live, start, openFinding, health } = useRun();
  const navigate = useNavigate();
  const worst = bySeverity(run.findings)[0];

  let text: string;
  let action: { label: string; go: () => void } | null = null;
  if (live) {
    text = run.paused
      ? "Press Resume when you're ready to carry on."
      : "Nothing needed from you. Follow each step on the attack path if you're curious.";
    action = { label: "Watch the attack path", go: () => navigate("/attack") };
  } else if (run.status === "refused") {
    text = "Phantom only tests targets on your allowlist. Check which ones are approved.";
    action = { label: "See the allowlist", go: () => navigate("/scope") };
  } else if (run.status === "error") {
    text = "Check that the backend and the lab are running, then try again.";
    action = { label: "Try again", go: () => start(run.mode) };
  } else if (run.status === "completed" && worst && ["critical", "high"].includes(toSeverity(worst.severity))) {
    text = `Start with the most serious one: ${worst.title}.`;
    action = { label: "See how to fix it", go: () => openFinding(worst.id) };
  } else if (run.status === "completed" && run.mode === "recon") {
    text = "The target is mapped. Next, scan it for weaknesses.";
    action = { label: "Start scan", go: () => start("scan") };
  } else if (run.status === "completed") {
    text = "Nothing urgent here. Save a report of what was checked.";
    action = { label: "Go to reports", go: () => navigate("/reports") };
  } else {
    text = "New here? Start a scan above. It's safe: Phantom only touches your practice lab.";
  }

  return (
    <Card className="flex flex-col items-start">
      <h2 className="text-heading">What to do next</h2>
      <p className="mb-8 mt-4 text-[17px] leading-relaxed text-ink-soft">{text}</p>
      {action && (
        <Button onClick={action.go} disabled={!health} className="mt-auto">
          {action.label}
          <Icon name="arrow" />
        </Button>
      )}
    </Card>
  );
}

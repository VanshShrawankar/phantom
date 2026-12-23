import { useState } from "react";
import { Link } from "react-router-dom";
import FindingCard from "../components/findings/FindingCard";
import { Empty, Group, PageHeader } from "../components/ui/Card";
import Segmented from "../components/ui/Segmented";
import { bySeverity, countBySeverity, SEV, SEVERITIES, toSeverity, type Severity } from "../lib/severity";
import { modeLabel, targetLabel } from "../lib/targets";
import { useRun } from "../state/RunProvider";

type Filter = "all" | Severity;

export default function Findings() {
  const { run, live, target } = useRun();
  const [picked, setPicked] = useState<Filter>("all");
  const counts = countBySeverity(run.findings);
  // Fall back to "all" if the chosen severity no longer has anything in it.
  const filter: Filter = picked !== "all" && counts[picked] === 0 ? "all" : picked;
  const options: { id: Filter; label: string }[] = [
    { id: "all", label: `All ${run.findings.length}` },
    ...SEVERITIES.filter((s) => counts[s] > 0).map((s) => ({ id: s, label: `${SEV[s].label} ${counts[s]}` })),
  ];
  const shown = bySeverity(run.findings).filter((f) => filter === "all" || toSeverity(f.severity) === filter);
  const name = targetLabel(target);

  return (
    <>
      <PageHeader
        title="Findings"
        blurb={
          run.findings.length
            ? `From the latest ${modeLabel(run.mode ?? "").toLowerCase()} of ${name}, most serious first. Select one to see what it means and how to fix it.`
            : "Weaknesses Phantom finds show up here, explained in plain English."
        }
        action={
          run.findings.length > 0 ? (
            <Segmented label="Filter by severity" options={options} value={filter} onChange={setPicked} />
          ) : undefined
        }
      />
      {shown.length > 0 ? (
        <Group key={filter} className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((f) => (
            <FindingCard key={f.id} finding={f} />
          ))}
        </Group>
      ) : live ? (
        <Empty title="Still looking" icon="search">Issues appear here as soon as Phantom finds them.</Empty>
      ) : run.status === "completed" && run.mode !== "recon" ? (
        <Empty title="No issues found" icon="check">Phantom finished testing {name} and didn't find any weaknesses.</Empty>
      ) : (
        <Empty
          title={`No findings for ${name} yet`}
          icon="bug"
          action={
            <Link to="/" className="btn btn-primary">
              Go to Overview
            </Link>
          }
        >
          Run a scan or exploit from the Overview. Findings from earlier sessions are in their PDF reports.
        </Empty>
      )}
    </>
  );
}

import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { askMentor, builtInNote, findingQuestion } from "../../lib/mentor";
import type { Finding } from "../../lib/run";
import { useRun } from "../../state/RunProvider";
import { SeverityBadge } from "../ui/Badge";
import Button from "../ui/Button";
import Disclosure from "../ui/Disclosure";
import Drawer from "../ui/Drawer";
import Logo from "../ui/Logo";

export default function FindingDrawer() {
  const { run, openFindingId, openFinding } = useRun();
  const finding = run.findings.find((f) => f.id === openFindingId);
  return (
    <Drawer open={!!finding} onClose={() => openFinding(null)} label={finding?.title ?? "Finding"}>
      {finding && <Detail key={finding.id} finding={finding} runId={run.runId ?? null} />}
    </Drawer>
  );
}

function Detail({ finding, runId }: { finding: Finding; runId: string | null }) {
  const { openFinding } = useRun();
  const navigate = useNavigate();
  const followUp = () => {
    openFinding(null);
    navigate("/mentor", { state: { question: findingQuestion(finding), runId } });
  };

  return (
    <>
      <SeverityBadge severity={finding.severity} />
      <h2 className="clear-both pt-5 text-[1.75rem] font-semibold leading-tight tracking-tight">{finding.title}</h2>
      {finding.endpoint && <p className="mt-3 break-all font-mono text-[14px] text-ink-soft">{finding.endpoint}</p>}

      <Explanation finding={finding} runId={runId} />

      {!!finding.cves?.length && (
        <>
          <h3 className="mt-8 text-heading">Known vulnerabilities (CVEs)</h3>
          <ul className="mt-3 space-y-2">
            {finding.cves.map((c) => (
              <li key={c.id} className="flex items-center gap-3 rounded-control border border-line bg-white/[0.03] px-4 py-2.5">
                <span className="font-mono text-[14px]">{c.id}</span>
                {c.severity && <SeverityBadge severity={c.severity} />}
                {c.cvss !== null && <span className="ml-auto text-[13px] text-ink-soft">CVSS {c.cvss}</span>}
              </li>
            ))}
          </ul>
        </>
      )}

      <h3 className="mt-8 text-heading">How to fix it</h3>
      <p className="mt-2 leading-relaxed text-ink-soft">{finding.remediation || "No fix was suggested for this one."}</p>

      <div className="mt-8 border-t border-line">
        <Disclosure title="Technical evidence">
          <p className="code">{finding.evidence || "None recorded."}</p>
          {finding.technique && (
            <p className="mt-3 text-[15px] text-ink-soft">
              MITRE ATT&CK technique <span className="font-mono text-[13px] text-ink">{finding.technique}</span>
            </p>
          )}
        </Disclosure>
      </div>
      <Button onClick={followUp} className="mt-6 w-full">
        Ask the AI Mentor about this
      </Button>
    </>
  );
}

const answers = new Map<string, string>();

function Explanation({ finding, runId }: { finding: Finding; runId: string | null }) {
  const { llm } = useRun();
  const key = `${runId}:${finding.id}`;
  const [answer, setAnswer] = useState(answers.get(key));
  const [failed, setFailed] = useState(false);
  // The offline engine returns the same generic text for every question, so
  // only ask the Mentor when a real model is behind it.
  const useAi = llm !== null && llm.backend !== "offline";

  useEffect(() => {
    if (!useAi || answers.has(key)) return;
    let current = true;
    askMentor(findingQuestion(finding), runId)
      .then((r) => {
        answers.set(key, r.answer);
        if (current) setAnswer(r.answer);
      })
      .catch(() => current && setFailed(true));
    return () => {
      current = false;
    };
  }, [useAi, key, finding, runId]);

  const loading = useAi && !answer && !failed;
  const text = answer ?? builtInNote(finding) ?? finding.evidence;

  return (
    <section aria-busy={loading} className="mt-7 rounded-card border border-accent/25 bg-accent/[0.09] p-6">
      <h3 className="flex items-center gap-2.5 font-semibold">
        <Logo className="h-5 w-5" />
        In plain English
      </h3>
      {loading ? (
        <div className="mt-4 space-y-2.5" aria-label="The AI Mentor is writing an explanation">
          {["w-full", "w-11/12", "w-2/3"].map((w) => (
            <div key={w} className={`shimmer h-3 rounded-full bg-white/20 ${w}`} />
          ))}
        </div>
      ) : (
        <>
          <p className="mt-2 whitespace-pre-wrap leading-relaxed">{text}</p>
          <p className="mt-3 text-[13px] text-ink-soft">
            {answer
              ? "Written by the AI Mentor from this scan's data."
              : failed
                ? "The AI Mentor couldn't answer, so this is Phantom's built-in explanation."
                : "Phantom's built-in explanation. Start Ollama to get one from the AI Mentor."}
          </p>
        </>
      )}
    </section>
  );
}

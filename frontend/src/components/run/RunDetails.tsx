import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { rise } from "../../lib/motion";
import type { RunState } from "../../lib/run";
import { Card } from "../ui/Card";
import Disclosure from "../ui/Disclosure";
import Segmented from "../ui/Segmented";
import AgentTerminal from "./AgentTerminal";
import MitreTimeline from "./MitreTimeline";

const TABS = [
  { id: "brain", label: "Agent brain" },
  { id: "outputs", label: "Tool outputs" },
];

/** The technical layer of a run: ATT&CK timeline beside the agent's own log. */
export default function RunDetails({ run, live, model }: { run: RunState; live: boolean; model?: string }) {
  const [tab, setTab] = useState("brain");
  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_1.35fr]">
      <Card title="MITRE ATT&CK timeline">
        <MitreTimeline run={run} live={live} />
      </Card>
      <Card className="min-w-0">
        <div className="mb-5">
          <Segmented label="Technical detail" options={TABS} value={tab} onChange={setTab} />
        </div>
        {/* Hidden rather than removed, so the log keeps typing behind the other tab. */}
        <div hidden={tab !== "brain"}>
          <AgentTerminal lines={run.lines} live={live} paused={run.status === "running" && run.paused} model={model} />
        </div>
        <AnimatePresence>
          {tab === "outputs" && (
            <motion.div variants={rise} initial="hidden" animate="show" className="h-[440px] overflow-y-auto pr-1">
              {run.outputs.length === 0 && <p className="text-[15px] text-ink-soft">This fills in once a scan starts.</p>}
              {run.outputs.map((o, i) => (
                <Disclosure key={i} title={o.title} hint={o.ok ? undefined : "Failed"}>
                  <p className={`mb-3 text-[15px] ${o.ok ? "text-ink-soft" : "text-crit"}`}>{o.summary}</p>
                  <pre className="code">
                    <span className="text-aqua">{o.command}</span>
                    {o.data !== undefined && "\n" + JSON.stringify(o.data, null, 2)}
                  </pre>
                </Disclosure>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
    </div>
  );
}

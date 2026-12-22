import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import RunGraph from "../components/RunGraph";
import AgentTerminal from "../components/AgentTerminal";
import AttackTimeline from "../components/AttackTimeline";
import Button from "../components/Button";
import { useAgentRun } from "../lib/run";

const LAB_TARGETS = [
  { label: "Juice Shop", target: "http://localhost:3000" },
  { label: "DVWA", target: "http://localhost:8081" },
];

const MODES = [
  { id: "recon", label: "Recon" },
  { id: "scan", label: "Scan" },
  { id: "exploit", label: "Exploit" },
];
const SEV_COLOR: Record<string, string> = {
  critical: "#ff3b4e", high: "#ff7849", medium: "#f5a623", low: "#22d3ee", info: "#8b949e",
};
const sevRank = (s: string) =>
  ({ critical: 4, high: 3, medium: 2, low: 1, info: 0 })[s] ?? 0;

export default function Run() {
  const { state, start } = useAgentRun();
  const [target, setTarget] = useState(LAB_TARGETS[0].target);
  const [mode, setMode] = useState("scan");
  const [openFinding, setOpenFinding] = useState<string | null>(null);
  const [llm, setLlm] = useState<{ backend: string; model: string } | null>(null);
  const live = state.status === "running";
  const activeStepObj = state.plan.find((s) => s.id === state.activeStep);

  useEffect(() => {
    fetch("/api/runs/llm").then((r) => r.json()).then(setLlm).catch(() => {});
  }, []);

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col gap-4">
      {/* Control bar */}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Agent Run</h1>
        <span className="rounded border border-line px-2 py-0.5 font-mono text-[10px] text-ink-muted">
          {llm ? `${llm.backend} · ${llm.model}` : "…"}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {LAB_TARGETS.map((t) => (
            <button
              key={t.target}
              onClick={() => setTarget(t.target)}
              className={`rounded-md border px-3 py-1.5 font-mono text-xs ${
                target === t.target
                  ? "border-cyan-neon text-cyan-neon"
                  : "border-line text-ink-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          ))}
          <div className="mx-1 flex overflow-hidden rounded-md border border-line">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => setMode(m.id)}
                className={`relative px-3 py-1.5 font-mono text-xs transition-colors ${
                  mode === m.id ? "text-cyan-neon" : "text-ink-muted hover:text-ink"
                }`}
              >
                {mode === m.id && (
                  <motion.span
                    layoutId="mode-active"
                    className="absolute inset-0 bg-cyan-neon/15"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <span className="relative">{m.label}</span>
              </button>
            ))}
          </div>
          <Button variant="go" onClick={() => start(target, mode)} disabled={live}>
            {live ? "running…" : `▶ launch ${mode}`}
          </Button>
        </div>
      </div>

      {/* Hero: graph + terminal */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="panel relative min-h-0 overflow-hidden p-4 lg:col-span-2"
        >
          <div className="pointer-events-none absolute inset-0 opacity-20">
            <div className="absolute inset-x-0 h-20 animate-scan bg-gradient-to-b from-cyan-neon/10 to-transparent" />
          </div>
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
                attack path
              </span>
              <div className="hidden items-center gap-2 sm:flex">
                {[
                  ["recon", "#22d3ee"],
                  ["weakness", "#f5a623"],
                  ["exploit", "#ff3b4e"],
                  ["escalation", "#ff7849"],
                ].map(([k, c]) => (
                  <span key={k} className="flex items-center gap-1 font-mono text-[9px] text-ink-muted">
                    <span className="h-2 w-2 rounded-full" style={{ background: c as string }} />
                    {k}
                  </span>
                ))}
              </div>
            </div>
            {state.status !== "idle" && (
              <span
                className={`font-mono text-[11px] ${
                  state.status === "refused" ? "text-danger" : "text-green-neon"
                }`}
              >
                ● {state.status}
                {state.findingsCount ? ` · ${state.findingsCount} findings` : ""}
              </span>
            )}
          </div>
          <div className="h-[calc(100%-2rem)]">
            {state.nodes.length === 0 ? (
              <div className="flex h-full items-center justify-center text-center">
                <div>
                  <div className="font-mono text-5xl text-cyan-neon/30">⬡</div>
                  <p className="mt-3 max-w-xs text-xs text-ink-muted">
                    Pick a lab target and launch. The attack path builds itself
                    as the agent reasons, step by step.
                  </p>
                </div>
              </div>
            ) : (
              <RunGraph nodes={state.nodes} edges={state.edges} />
            )}
          </div>

          {/* Plain-English caption of the active step. */}
          <AnimatePresence>
            {activeStepObj && (
              <motion.div
                key={activeStepObj.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute inset-x-4 bottom-4 flex items-center gap-3 rounded-lg border border-green-neon/30 bg-black/50 px-4 py-2.5 backdrop-blur-xl"
              >
                <span className="relative flex h-2.5 w-2.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-neon opacity-70" />
                  <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-neon" />
                </span>
                <span className="text-sm text-ink">{activeStepObj.title}</span>
                <span className="ml-auto font-mono text-[10px] text-green-neon">
                  {activeStepObj.technique}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          className="panel min-h-0 p-4"
        >
          <AgentTerminal lines={state.lines} live={live} />
        </motion.div>
      </div>

      {/* Bottom: ATT&CK timeline + findings */}
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="panel p-3 lg:col-span-2">
          <AttackTimeline plan={state.plan} nodes={state.nodes} activeStep={state.activeStep} />
        </div>
        <div className="panel max-h-44 overflow-auto p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              findings {state.findings.length ? `· ${state.findings.length}` : ""}
            </span>
            <div className="flex gap-1">
              {(["critical", "high", "medium", "low"] as const).map((sv) => {
                const n = state.findings.filter((f) => f.severity === sv).length;
                if (!n) return null;
                return (
                  <span
                    key={sv}
                    className="rounded px-1 font-mono text-[9px]"
                    style={{ color: SEV_COLOR[sv], background: `${SEV_COLOR[sv]}1a` }}
                  >
                    {n} {sv[0].toUpperCase()}
                  </span>
                );
              })}
            </div>
          </div>
          {state.findings.length === 0 ? (
            <p className="font-mono text-[11px] text-ink-muted">
              {mode === "recon" ? "run a scan or exploit to surface findings" : "no findings yet"}
            </p>
          ) : (
            <div className="space-y-1">
              {state.findings
                .slice()
                .sort((a, b) => sevRank(b.severity) - sevRank(a.severity))
                .map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setOpenFinding(openFinding === f.id ? null : f.id)}
                    className="w-full rounded px-1 py-0.5 text-left hover:bg-white/5"
                  >
                    <div className="flex items-start gap-2 text-[11px]">
                      <span
                        className="mt-0.5 shrink-0 rounded px-1 font-mono text-[9px] uppercase"
                        style={{ color: SEV_COLOR[f.severity], background: `${SEV_COLOR[f.severity]}1a` }}
                      >
                        {f.severity}
                      </span>
                      <span className="text-ink">{f.title}</span>
                      <span className="ml-auto font-mono text-[9px] text-ink-muted">{f.technique}</span>
                    </div>
                    {openFinding === f.id && (
                      <div className="mt-1 space-y-1 border-l border-line pl-2 text-[10px] text-ink-muted">
                        {f.endpoint && <div className="font-mono text-cyan-neon">{f.endpoint}</div>}
                        <div><span className="text-ink">evidence:</span> {f.evidence}</div>
                        <div><span className="text-ink">fix:</span> {f.remediation}</div>
                      </div>
                    )}
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

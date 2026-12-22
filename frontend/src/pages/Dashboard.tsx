import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Panel, Stat } from "../components/Panel";
import { api, type Health, type AuditEvent } from "../lib/api";
import { panelIn } from "../lib/motion";

interface RunRow {
  run_id: string;
  target: string;
  mode: string;
  status: string;
  findings: number;
}

export default function Dashboard() {
  const [health, setHealth] = useState<Health | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [runs, setRuns] = useState<RunRow[]>([]);

  useEffect(() => {
    api.health().then(setHealth).catch(() => setHealth(null));
    api.audit(8).then((r) => setEvents(r.events)).catch(() => {});
    fetch("/api/runs").then((r) => r.json()).then((d) => setRuns(d.runs ?? [])).catch(() => {});
  }, []);

  const refused = events.filter((e) => e.decision === "refused").length;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <motion.div
        variants={panelIn}
        initial="hidden"
        animate="show"
        className="panel relative overflow-hidden p-8"
      >
        <div className="pointer-events-none absolute inset-0 opacity-30">
          <div className="absolute inset-x-0 h-24 animate-scan bg-gradient-to-b from-cyan-neon/10 to-transparent" />
        </div>
        <div className="relative">
          <div className="font-mono text-xs uppercase tracking-[0.3em] text-cyan-neon">
            Autonomous AI Red-Team Platform
          </div>
          <h1 className="mt-3 max-w-2xl text-3xl font-semibold leading-tight">
            An AI agent that plans, recons, finds and (in the lab) exploits —
            live, in a command center you can watch.
          </h1>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/scope"
              className="rounded-lg border border-cyan-neon/40 bg-cyan-neon/10 px-4 py-2 font-mono text-sm text-cyan-neon shadow-glow hover:bg-cyan-neon/20"
            >
              Test the scope lock →
            </Link>
            <Link
              to="/run"
              className="rounded-lg border border-line px-4 py-2 font-mono text-sm text-ink-muted hover:text-ink"
            >
              Agent Run View (Phase 2)
            </Link>
          </div>
        </div>
      </motion.div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="System"
          value={health ? health.status.toUpperCase() : "…"}
          accent={health ? "green" : "muted"}
        />
        <Stat label="Version" value={health?.version ?? "—"} accent="cyan" />
        <Stat
          label="Scope Lock"
          value={health?.scope_lock ? "ENGAGED" : "OFF"}
          accent="green"
        />
        <Stat label="Blocked (recent)" value={String(refused)} accent="danger" />
      </div>

      {runs.length > 0 && (
        <Panel title="Recent Runs" subtitle="Agent operations against the lab" index={0} interactive>
          <div className="space-y-1.5">
            {runs.slice(0, 6).map((r) => (
              <div key={r.run_id} className="flex items-center gap-3 border-b border-line/40 py-1.5 text-sm">
                <span className="rounded bg-white/5 px-2 py-0.5 font-mono text-[10px] uppercase text-cyan-neon">
                  {r.mode}
                </span>
                <span className="font-mono text-xs text-ink">{r.target}</span>
                <span
                  className={`ml-auto font-mono text-[11px] ${
                    r.status === "refused" ? "text-danger" : "text-green-neon"
                  }`}
                >
                  {r.status}
                </span>
                <span className="font-mono text-[11px] text-ink-muted">{r.findings} findings</span>
              </div>
            ))}
          </div>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Build Progress" subtitle="Phased roadmap" index={0} className="lg:col-span-2" interactive>
          <ol className="space-y-2 text-sm">
            {[
              ["Phase 0", "Skeleton · lab · Safety Engine · UI shell", true],
              ["Phase 1", "Passive OSINT recon + attack-surface map", false],
              ["Phase 2", "Ollama + agent loop + live run view", false],
              ["Phase 3", "Tool arsenal + CVE/ATT&CK knowledge base", false],
              ["Phase 4", "Active scanning + vuln identification", false],
              ["Phase 5", "Exploitation + self-correction + chaining", false],
            ].map(([p, d, done]) => (
              <li key={p as string} className="flex items-center gap-3">
                <span
                  className={`font-mono text-xs ${
                    done ? "text-green-neon" : "text-ink-muted"
                  }`}
                >
                  {done ? "●" : "○"} {p}
                </span>
                <span className={done ? "text-ink" : "text-ink-muted"}>{d}</span>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel title="Recent Activity" subtitle="From the audit trail" index={1} interactive>
          <div className="space-y-1 font-mono text-[11px]">
            {events.length === 0 && (
              <div className="text-ink-muted">backend idle — no events</div>
            )}
            {events.map((e, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className={e.decision === "allowed" ? "text-green-neon" : "text-danger"}>
                  {e.decision === "allowed" ? "✓" : "✗"}
                </span>
                <span className="text-ink">{e.action}</span>
                <span className="text-ink-muted">{e.target ?? ""}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

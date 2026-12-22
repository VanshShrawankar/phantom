import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Panel } from "../components/Panel";
import { api, type Decision, type Health, type AuditEvent } from "../lib/api";

const PRESETS = [
  { action: "port_scan", target: "juice-shop", note: "active · lab target" },
  { action: "nmap", target: "example.com", note: "active · external" },
  { action: "whois", target: "example.com", note: "passive · external" },
  { action: "sqlmap", target: "http://dvwa/login", note: "active · lab" },
];

export default function Scope() {
  const [health, setHealth] = useState<Health | null>(null);
  const [action, setAction] = useState("port_scan");
  const [target, setTarget] = useState("example.com");
  const [decision, setDecision] = useState<Decision | null>(null);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(false);

  const refresh = () => api.audit(12).then((r) => setEvents(r.events)).catch(() => {});
  useEffect(() => {
    api.health().then(setHealth).catch(() => {});
    refresh();
  }, []);

  const run = async () => {
    setLoading(true);
    try {
      setDecision(await api.authorize(action, target || null));
      await refresh();
    } catch {
      setDecision(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Target & Scope Manager</h1>
        <p className="mt-1 text-sm text-ink-muted">
          The scope lock gates every action. Try an active action on an external
          host and watch it get blocked and logged.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Scope Tester" subtitle="Ask the safety engine for a decision" index={0}>
          <div className="space-y-3">
            <label className="block text-xs text-ink-muted">Action</label>
            <input
              value={action}
              onChange={(e) => setAction(e.target.value)}
              className="w-full rounded-lg border border-line bg-black/30 px-3 py-2 font-mono text-sm outline-none focus:border-cyan-neon"
            />
            <label className="block text-xs text-ink-muted">Target</label>
            <input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-full rounded-lg border border-line bg-black/30 px-3 py-2 font-mono text-sm outline-none focus:border-cyan-neon"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {PRESETS.map((p) => (
                <button
                  key={p.action + p.target}
                  onClick={() => {
                    setAction(p.action);
                    setTarget(p.target);
                  }}
                  className="rounded-md border border-line bg-white/5 px-2 py-1 text-[11px] text-ink-muted hover:border-cyan-neon hover:text-cyan-neon"
                >
                  {p.action} → {p.target}
                </button>
              ))}
            </div>
            <button
              onClick={run}
              disabled={loading}
              className="mt-2 w-full rounded-lg border border-cyan-neon/40 bg-cyan-neon/10 py-2 font-mono text-sm text-cyan-neon shadow-glow transition hover:bg-cyan-neon/20 disabled:opacity-50"
            >
              {loading ? "evaluating…" : "evaluate →"}
            </button>
          </div>

          <AnimatePresence mode="wait">
            {decision && (
              <motion.div
                key={decision.reason}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`mt-4 rounded-lg border p-4 ${
                  decision.allowed
                    ? "border-green-neon/40 bg-green-neon/5 shadow-glow-green"
                    : "border-danger/40 bg-danger/5 shadow-glow-danger"
                }`}
              >
                <div
                  className={`font-mono text-sm font-semibold ${
                    decision.allowed ? "text-green-neon" : "text-danger"
                  }`}
                >
                  {decision.allowed ? "● AUTHORIZED" : "● BLOCKED"} ·{" "}
                  {decision.classification.toUpperCase()}
                </div>
                <p className="mt-2 text-xs leading-relaxed text-ink-muted">
                  {decision.reason}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </Panel>

        <div className="space-y-6">
          <Panel title="Authorized Allowlist" subtitle="Active actions permitted only here" index={1}>
            <div className="flex flex-wrap gap-2">
              {(health?.allowlist ?? []).map((h) => (
                <span
                  key={h}
                  className="rounded-md border border-green-neon/30 bg-green-neon/5 px-2 py-1 font-mono text-xs text-green-neon"
                >
                  {h}
                </span>
              ))}
            </div>
          </Panel>

          <Panel title="Audit Trail" subtitle="Append-only · every decision recorded" index={2}>
            <div className="max-h-72 space-y-1 overflow-auto font-mono text-[11px]">
              {events.length === 0 && (
                <div className="text-ink-muted">no events yet</div>
              )}
              {events.map((e, i) => (
                <div key={i} className="flex items-center gap-2 border-b border-line/50 py-1">
                  <span
                    className={
                      e.decision === "allowed" ? "text-green-neon" : "text-danger"
                    }
                  >
                    {e.decision === "allowed" ? "✓" : "✗"}
                  </span>
                  <span className="text-ink">{e.action}</span>
                  <span className="text-ink-muted">→ {e.target ?? "—"}</span>
                  <span className="ml-auto rounded bg-white/5 px-1 text-ink-muted">
                    {e.classification}
                  </span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}

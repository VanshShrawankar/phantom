import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Panel } from "../components/Panel";

interface Msg {
  role: "you" | "mentor";
  text: string;
  sources?: string[];
  grounded?: boolean;
}
interface RunRow {
  run_id: string;
  target: string;
  mode: string;
}

const SUGGESTIONS = [
  "What is T1190 and why does it matter?",
  "Explain the sqlmap tool",
  "What is SQL injection?",
  "Explain the findings from this run",
];

export default function Mentor() {
  const [runs, setRuns] = useState<RunRow[]>([]);
  const [runId, setRunId] = useState<string>("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/runs").then((r) => r.json()).then((d) => setRuns(d.runs ?? [])).catch(() => {});
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    setMsgs((m) => [...m, { role: "you", text: question }]);
    setQ("");
    setBusy(true);
    try {
      const res = await fetch("/api/mentor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, run_id: runId || null }),
      });
      const d = await res.json();
      setMsgs((m) => [...m, { role: "mentor", text: d.answer, sources: d.sources, grounded: d.grounded }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "mentor", text: "Error: " + e }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-7rem)] flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">AI Mentor</h1>
          <p className="text-sm text-ink-muted">
            Grounded only in your real run data + knowledge base. It won't make things up.
          </p>
        </div>
        <select
          value={runId}
          onChange={(e) => setRunId(e.target.value)}
          className="rounded-lg border border-line bg-black/30 px-3 py-2 font-mono text-xs text-ink outline-none"
        >
          <option value="">no run context</option>
          {runs.map((r) => (
            <option key={r.run_id} value={r.run_id}>
              {r.mode} · {r.target}
            </option>
          ))}
        </select>
      </div>

      <Panel className="flex min-h-0 flex-1 flex-col">
        <div className="flex-1 space-y-3 overflow-auto pr-2">
          {msgs.length === 0 && (
            <div className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((sg) => (
                <button
                  key={sg}
                  onClick={() => ask(sg)}
                  className="rounded-lg border border-line bg-white/5 px-3 py-1.5 text-xs text-ink-muted hover:border-cyan-neon hover:text-cyan-neon"
                >
                  {sg}
                </button>
              ))}
            </div>
          )}
          {msgs.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={m.role === "you" ? "flex justify-end" : "flex justify-start"}
            >
              <div
                className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm ${
                  m.role === "you"
                    ? "bg-cyan-neon/10 text-ink"
                    : "border border-line bg-black/30 text-ink"
                }`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>
                {m.role === "mentor" && m.sources && m.sources.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1 border-t border-line/50 pt-2">
                    <span className="font-mono text-[9px] text-ink-muted">grounded in:</span>
                    {m.sources.map((sc) => (
                      <span key={sc} className="rounded bg-green-neon/10 px-1 font-mono text-[9px] text-green-neon">
                        {sc}
                      </span>
                    ))}
                  </div>
                )}
                {m.role === "mentor" && m.grounded === false && (
                  <span className="mt-1 block font-mono text-[9px] text-sev-medium">
                    ⚠ no matching real data — nothing fabricated
                  </span>
                )}
              </div>
            </motion.div>
          ))}
          {busy && <div className="font-mono text-xs text-ink-muted">mentor thinking…</div>}
          <div ref={end} />
        </div>

        <div className="mt-3 flex gap-2 border-t border-line pt-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && ask(q)}
            placeholder="Ask about a tool, an ATT&CK technique, or this run's findings…"
            className="flex-1 rounded-lg border border-line bg-black/30 px-4 py-2.5 text-sm outline-none focus:border-cyan-neon"
          />
          <button
            onClick={() => ask(q)}
            disabled={busy}
            className="rounded-lg border border-cyan-neon/40 bg-cyan-neon/10 px-5 font-mono text-sm text-cyan-neon hover:bg-cyan-neon/20 disabled:opacity-50"
          >
            ask →
          </button>
        </div>
      </Panel>
    </div>
  );
}

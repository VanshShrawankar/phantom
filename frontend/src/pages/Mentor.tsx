import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import Button from "../components/ui/Button";
import { PageHeader } from "../components/ui/Card";
import Logo from "../components/ui/Logo";
import { askMentor } from "../lib/mentor";
import { rise } from "../lib/motion";
import { formatWhen } from "../lib/runs";
import { modeLabel, targetLabel } from "../lib/targets";
import { useRun } from "../state/RunProvider";

interface Msg {
  role: "you" | "mentor";
  text: string;
  sources?: string[];
  grounded?: boolean;
}

const SUGGESTIONS = [
  "What is T1190 and why does it matter?",
  "Explain the sqlmap tool",
  "What is SQL injection?",
  "Explain the findings from this run",
];

export default function Mentor() {
  const { history, llm, run } = useRun();
  const handoff = useLocation().state as { question?: string; runId?: string | null } | null;
  const [runId, setRunId] = useState(handoff?.runId ?? run.runId ?? "");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState(handoff?.question ?? "");
  const [busy, setBusy] = useState(false);
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight, behavior: "smooth" });
  }, [msgs, busy]);

  const ask = async (question: string) => {
    if (!question.trim() || busy) return;
    setMsgs((m) => [...m, { role: "you", text: question }]);
    setQ("");
    setBusy(true);
    try {
      const d = await askMentor(question, runId || null);
      setMsgs((m) => [...m, { role: "mentor", text: d.answer, sources: d.sources, grounded: d.grounded }]);
    } catch (e) {
      const why = e instanceof Error ? e.message : String(e);
      setMsgs((m) => [...m, { role: "mentor", text: `I couldn't answer that: ${why}` }]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="AI Mentor"
        blurb="Ask anything about your scans, a tool or an attack technique. Answers come from your real data."
        action={
          <label className="text-[14px] text-ink-soft">
            <span className="mb-1.5 block">Talk about</span>
            <select value={runId} onChange={(e) => setRunId(e.target.value)} className="field select max-w-[340px]">
              <option value="">No specific run</option>
              {history.map((r) => (
                <option key={r.run_id} value={r.run_id}>
                  {modeLabel(r.mode)} of {targetLabel(r.target)}, {formatWhen(r.created_at)}
                </option>
              ))}
            </select>
          </label>
        }
      />

      {llm?.backend === "offline" && (
        <p className="mb-5 rounded-card border border-warn/25 bg-warn/10 px-5 py-4 text-[15px]">
          No AI model is running. Answers come straight from the knowledge base and your run
          data — accurate, just not rephrased. Start Ollama and restart the backend for
          conversational replies.
        </p>
      )}

      <div className="card flex h-[min(640px,62vh)] min-h-[400px] flex-col p-4 sm:p-6">
        <div ref={log} role="log" aria-label="Conversation" className="flex-1 space-y-5 overflow-y-auto p-2">
          {msgs.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Logo className="mb-8 h-14 w-14" />
              <h2 className="text-[1.5rem] font-semibold tracking-[-0.03em]">What would you like to understand?</h2>
              <div className="mt-6 flex max-w-xl flex-wrap justify-center gap-2.5">
                {SUGGESTIONS.map((s) => (
                  <Button key={s} onClick={() => ask(s)} className="!whitespace-normal !px-4 !py-2">
                    {s}
                  </Button>
                ))}
              </div>
            </div>
          )}
          {msgs.map((m, i) => (
            <motion.div
              key={i}
              variants={rise}
              initial="hidden"
              animate="show"
              className={`flex gap-3.5 ${m.role === "you" ? "justify-end" : ""}`}
            >
              {m.role === "mentor" && <Logo className="mt-1.5 h-7 w-7" />}
              <div
                className={`max-w-[85%] rounded-card px-5 py-3.5 sm:max-w-[75%] ${
                  m.role === "you" ? "border border-accent/40 bg-accent/25" : "border border-line bg-white/[0.05]"
                }`}
              >
                <p className="whitespace-pre-wrap break-words leading-relaxed">{m.text}</p>
                {!!m.sources?.length && (
                  <p className="mt-2 text-[13px] text-ink-soft">
                    Based on <span className="font-mono text-[12px]">{m.sources.join(", ")}</span>
                  </p>
                )}
                {m.grounded === false && (
                  <p className="mt-2 text-[13px] text-warn">Nothing in your data matched, so nothing was made up.</p>
                )}
              </div>
            </motion.div>
          ))}
          {busy && (
            <p role="status" className="flex items-center gap-3.5 text-[15px] text-ink-soft">
              <Logo live className="h-7 w-7" />
              <span className="shimmer">Thinking…</span>
            </p>
          )}
        </div>
        <form
          className="mt-4 flex gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            ask(q);
          }}
        >
          <input
            aria-label="Your question"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ask a question"
            className="field flex-1"
          />
          <Button type="submit" variant="primary" disabled={busy || !q.trim()}>
            Ask
          </Button>
        </form>
      </div>
    </>
  );
}

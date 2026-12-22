import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Panel, Stat } from "../components/Panel";

interface Result {
  id: string;
  name: string;
  mode: string;
  passed: boolean;
  steps: number;
  findings: number;
  seconds: number;
}
interface Scorecard {
  generated_at: string;
  model: string;
  backend: string;
  total: number;
  passed: number;
  success_rate: number;
  total_steps: number;
  total_seconds: number;
  results: Result[];
}

const AXIS = { stroke: "#8b949e", fontSize: 11, fontFamily: "JetBrains Mono" };

export default function Benchmark() {
  const [card, setCard] = useState<Scorecard | null>(null);
  const [running, setRunning] = useState(false);

  const load = () =>
    fetch("/api/bench/results")
      .then((r) => r.json())
      .then((d) => d.latest && setCard(d.latest))
      .catch(() => {});

  useEffect(() => {
    load();
  }, []);

  const run = async () => {
    setRunning(true);
    try {
      setCard(await fetch("/api/bench/run", { method: "POST" }).then((r) => r.json()));
    } finally {
      setRunning(false);
    }
  };

  const chartData = (card?.results ?? []).map((r) => ({
    name: r.name.replace(/ .*/, ""),
    full: r.name,
    seconds: r.seconds,
    steps: r.steps,
    passed: r.passed,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Benchmark Scoreboard</h1>
          <p className="mt-1 text-sm text-ink-muted">
            A fixed suite of lab challenges. Reproducible, comparable across models.
          </p>
        </div>
        <button
          onClick={run}
          disabled={running}
          className="rounded-lg border border-green-neon/40 bg-green-neon/10 px-5 py-2 font-mono text-sm text-green-neon shadow-glow-green hover:bg-green-neon/20 disabled:opacity-50"
        >
          {running ? "running suite…" : "▶ run benchmark"}
        </button>
      </div>

      {!card ? (
        <Panel>
          <div className="py-16 text-center text-ink-muted">
            <div className="font-mono text-4xl text-cyan-neon/30">📊</div>
            <p className="mt-3 text-sm">Run the benchmark to generate a scorecard.</p>
          </div>
        </Panel>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Success Rate"
              value={`${Math.round(card.success_rate * 100)}%`}
              accent={card.success_rate === 1 ? "green" : "cyan"}
            />
            <Stat label="Passed" value={`${card.passed}/${card.total}`} accent="green" />
            <Stat label="Total Steps" value={String(card.total_steps)} accent="cyan" />
            <Stat label="Total Time" value={`${card.total_seconds}s`} accent="cyan" />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Time per Challenge" subtitle={`model: ${card.backend} · ${card.model}`} index={0}>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 8, left: -18 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(139,148,163,0.12)" />
                  <XAxis dataKey="name" tick={AXIS} interval={0} angle={-20} textAnchor="end" height={54} />
                  <YAxis tick={AXIS} unit="s" />
                  <Tooltip
                    contentStyle={{
                      background: "#0d1117",
                      border: "1px solid rgba(139,148,163,0.3)",
                      borderRadius: 10,
                      fontFamily: "JetBrains Mono",
                      fontSize: 12,
                    }}
                    labelStyle={{ color: "#e6edf3" }}
                    formatter={(v: number) => [`${v}s`, "time"]}
                  />
                  <Bar dataKey="seconds" radius={[4, 4, 0, 0]}>
                    {chartData.map((d, i) => (
                      <Cell key={i} fill={d.passed ? "#22d3ee" : "#ff3b4e"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </Panel>

            <Panel title="Scorecard" subtitle="Per-challenge results" index={1}>
              <div className="space-y-1.5">
                {card.results.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 border-b border-line/40 py-1.5 text-sm">
                    <span className={r.passed ? "text-green-neon" : "text-danger"}>
                      {r.passed ? "✓" : "✗"}
                    </span>
                    <span className="text-ink">{r.name}</span>
                    <span className="rounded bg-white/5 px-1.5 font-mono text-[10px] text-ink-muted">
                      {r.mode}
                    </span>
                    <span className="ml-auto font-mono text-[11px] text-ink-muted">
                      {r.steps} steps · {r.findings} find · {r.seconds}s
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </>
      )}
    </div>
  );
}

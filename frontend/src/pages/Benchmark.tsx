import { useEffect, useState } from "react";
import { Badge, Legend } from "../components/ui/Badge";
import Bar from "../components/ui/Bar";
import Button from "../components/ui/Button";
import { Card, Empty, ErrorNote, Group, Metric, PageHeader } from "../components/ui/Card";
import Disclosure from "../components/ui/Disclosure";
import Icon from "../components/ui/Icon";
import { modeLabel } from "../lib/targets";
import { palette } from "../theme/palette";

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
  model: string;
  backend: string;
  driver?: string;
  total: number;
  passed: number;
  success_rate: number;
  total_steps: number;
  total_seconds: number;
  results: Result[];
}

const PASS = palette.ok;
const FAIL = palette.crit;

export default function Benchmark() {
  const [card, setCard] = useState<Scorecard | null>(null);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch("/api/bench/results")
      .then((r) => r.json())
      .then((d) => d.latest && setCard(d.latest))
      .catch(() => {});
  }, []);

  const run = async () => {
    setRunning(true);
    setFailed(false);
    try {
      const res = await fetch("/api/bench/run", { method: "POST" });
      if (!res.ok) throw new Error(res.statusText);
      setCard(await res.json());
    } catch {
      setFailed(true);
    } finally {
      setRunning(false);
    }
  };

  const slowest = Math.max(0.001, ...(card?.results ?? []).map((r) => r.seconds));

  return (
    <>
      <PageHeader
        title="Benchmark"
        blurb="The same set of lab challenges every time, so you can compare how well different AI models do."
        action={
          <Button variant="primary" onClick={run} disabled={running}>
            {running ? "Running…" : "Run benchmark"}
          </Button>
        }
      />
      {failed && (
        <div className="mb-6">
          <ErrorNote>The benchmark didn't finish. Check that the backend and lab are running.</ErrorNote>
        </div>
      )}
      {!card ? (
        <Empty title="No results yet" icon="chart">Run the benchmark to get your first scorecard.</Empty>
      ) : (
        <Group className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            <Badge color={card.driver === "ai" ? palette.accent : palette.inkSoft}>
              {card.driver === "ai" ? "AI-driven" : card.driver === "mixed" ? "Mixed" : "Scripted (no LLM)"}
            </Badge>
            <span className="text-[14px] text-ink-soft">
              {card.driver === "ai" ? `The agent chose each step using ${card.model}.` : "Steps followed the planned order; no AI model was driving."}
            </span>
          </div>
          <Group className="grid grid-cols-2 gap-5 lg:grid-cols-4">
            <Metric label="Success rate" value={`${Math.round(card.success_rate * 100)}%`} />
            <Metric label="Passed" value={`${card.passed} of ${card.total}`} />
            <Metric label="Steps taken" value={card.total_steps} />
            <Metric label="Total time" value={`${card.total_seconds.toFixed(1)}s`} />
          </Group>

          <Card title="Time per challenge" subtitle={`In seconds, using ${card.model}`}>
            <Legend
              className="mb-6"
              items={[
                ["Passed", PASS],
                ["Failed", FAIL],
              ]}
            />
            <ul className="space-y-5 sm:space-y-4">
              {card.results.map((r, i) => (
                <li key={r.id} className="grid grid-cols-[1fr_56px] items-center gap-x-4 gap-y-2 text-[15px] sm:grid-cols-[270px_1fr_56px]">
                  <span className="col-span-2 flex items-center gap-2.5 sm:col-span-1">
                    {/* Icon as well as colour, so pass / fail never relies on red vs green. */}
                    <Icon name={r.passed ? "check" : "close"} className={`h-4 w-4 ${r.passed ? "text-ok" : "text-crit"}`} />
                    {r.name}
                  </span>
                  <Bar share={r.seconds / slowest} color={r.passed ? PASS : FAIL} delay={i * 0.05} />
                  <span className="text-right tabular-nums">{r.seconds.toFixed(2)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="!py-2">
            <Disclosure title="Every challenge" hint={`${card.passed} of ${card.total} passed`}>
              <ul>
                {card.results.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line py-3 text-[15px] last:border-0">
                    <span className="font-medium">{r.name}</span>
                    <span className="text-ink-soft">
                      {modeLabel(r.mode)}, {r.steps} steps, {r.findings} findings, {r.seconds}s
                    </span>
                    <span className="ml-auto">
                      <Badge color={r.passed ? PASS : FAIL}>{r.passed ? "Passed" : "Failed"}</Badge>
                    </span>
                  </li>
                ))}
              </ul>
            </Disclosure>
          </Card>
        </Group>
      )}
    </>
  );
}

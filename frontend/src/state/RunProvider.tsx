import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, type Health } from "../lib/api";
import { EMPTY, useAgentRun, type RunState } from "../lib/run";
import { listRuns, type RunRow } from "../lib/runs";
import { LAB_TARGETS } from "../lib/targets";

export interface LlmInfo {
  backend: string;
  model: string;
}

interface RunContextValue {
  /** The run for the selected target (empty if that target hasn't been run). */
  run: RunState;
  live: boolean;
  paused: boolean;
  /** Pause was pressed, but the current tool is still finishing. */
  pausing: boolean;
  target: string;
  setTarget: (t: string) => void;
  mode: string;
  setMode: (m: string) => void;
  start: (mode?: string) => void;
  pause: () => void;
  resume: () => void;
  history: RunRow[];
  /** undefined while loading, null if the backend can't be reached. */
  health: Health | null | undefined;
  llm: LlmInfo | null;
  openFindingId: string | null;
  openFinding: (id: string | null) => void;
}

const Ctx = createContext<RunContextValue | null>(null);

/** Holds the agent run above the router, so it survives moving between pages. */
export function RunProvider({ children }: { children: React.ReactNode }) {
  const { state, paused, pausing, start: startRun, pause, resume } = useAgentRun();
  const [target, setTarget] = useState(state.target ?? LAB_TARGETS[0].target);
  const [mode, setMode] = useState("scan");
  const [history, setHistory] = useState<RunRow[]>([]);
  const [health, setHealth] = useState<Health | null | undefined>(undefined);
  const [llm, setLlm] = useState<LlmInfo | null>(null);
  const [openFindingId, openFinding] = useState<string | null>(null);

  // Load on arrival, and again whenever a run starts or ends.
  useEffect(() => {
    const load = () => {
      api.health().then(setHealth).catch(() => setHealth(null));
      listRuns().then(setHistory).catch(() => {});
    };
    load();
    // The backend saves a run just after announcing that it finished.
    const again = setTimeout(load, 800);
    return () => clearTimeout(again);
  }, [state.status]);

  useEffect(() => {
    fetch("/api/runs/llm")
      .then((r) => (r.ok ? r.json() : null))
      .then(setLlm)
      .catch(() => {});
  }, []);

  const start = useCallback(
    (override?: string) => {
      const next = override ?? mode;
      setMode(next);
      openFinding(null);
      startRun(target, next);
    },
    [mode, target, startRun]
  );

  const run = state.target === target ? state : EMPTY;
  const value = useMemo<RunContextValue>(
    () => ({
      run,
      live: state.status === "running",
      paused,
      pausing,
      target,
      setTarget,
      mode,
      setMode,
      start,
      pause,
      resume,
      history,
      health,
      llm,
      openFindingId,
      openFinding,
    }),
    [run, state.status, paused, pausing, target, mode, start, pause, resume, history, health, llm, openFindingId]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useRun() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useRun must be used inside <RunProvider>");
  return v;
}

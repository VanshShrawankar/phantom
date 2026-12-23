import { useCallback, useEffect, useRef, useState } from "react";

export type RunEvent =
  | { type: "run_started"; run_id: string; target: string; mode: string; model: string; backend: string; driver: string }
  | { type: "plan"; steps: PlanStep[] }
  | { type: "decision"; step_id: string; choice: string; reason: string; driver?: string }
  | { type: "node"; id: string; label: string; kind: string; technique: string; status: string; severity?: string }
  | { type: "edge"; source: string; target: string }
  | { type: "node_status"; id: string; status: string }
  | { type: "step_start"; step_id: string; title: string; technique: string }
  | { type: "thought"; step_id: string; token: string }
  | { type: "command"; step_id: string; text: string }
  | { type: "observation"; step_id: string; ok: boolean; refused?: boolean; summary: string; data_preview?: unknown }
  | { type: "finding"; step_id: string; id: string; title: string; severity: string; technique: string; evidence: string; remediation: string; endpoint: string; cves?: CveRef[] }
  | { type: "step_complete"; step_id: string; ok: boolean }
  | { type: "run_complete"; status: string; findings_count: number; summary: string; findings?: unknown[] }
  | { type: "error"; message: string }
  | { type: "paused" }
  | { type: "resumed" }
  | { type: "disconnected" };

export interface CveRef {
  id: string;
  cvss: number | null;
  severity: string | null;
}

export interface Finding {
  id: string;
  title: string;
  severity: string;
  technique: string;
  evidence: string;
  remediation: string;
  endpoint: string;
  cves?: CveRef[];
}

export interface PlanStep {
  id: string;
  title: string;
  technique: string;
  tool: string;
  phase: string;
}
export interface GraphNode {
  id: string;
  label: string;
  kind: string;
  technique: string;
  status: string;
  severity?: string;
}
export interface GraphEdge {
  source: string;
  target: string;
}
export interface TermLine {
  kind: "thought" | "command" | "observation" | "system";
  text: string;
  ok?: boolean;
}

export interface StepOutput {
  stepId: string;
  title: string;
  command: string;
  ok: boolean;
  summary: string;
  data?: unknown;
}

export interface RunState {
  status: "idle" | "running" | "completed" | "refused" | "error";
  /** The backend has confirmed that the agent is halted. */
  paused?: boolean;
  runId?: string;
  target?: string;
  mode?: string;
  backend?: string;
  model?: string;
  /** "ai" when the LLM is choosing steps, "scripted" without one. */
  driver?: string;
  plan: PlanStep[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  lines: TermLine[];
  activeStep?: string;
  lastCommand?: string;
  summary?: string;
  findingsCount: number;
  findings: Finding[];
  outputs: StepOutput[];
}

export const EMPTY: RunState = {
  status: "idle",
  plan: [],
  nodes: [],
  edges: [],
  lines: [],
  findingsCount: 0,
  findings: [],
  outputs: [],
};

// The last finished run is kept for this browser tab, so a refresh doesn't
// wipe the findings (the API has no endpoint to read them back).
const STORE_KEY = "phantom:last-run";

function restore(): RunState {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "null");
    return saved?.status === "completed" ? { ...EMPTY, ...saved } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export function useAgentRun() {
  const [state, setState] = useState<RunState>(restore);
  const [pauseAsked, setPauseAsked] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const pauseRef = useRef(false);

  useEffect(() => {
    if (state.status !== "completed") return;
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: the run still works, it just won't survive a refresh */
    }
  }, [state]);

  // Browsers can keep a page you've left alive for the Back button, connection
  // included. Hang up explicitly so a paused run ends when you leave.
  useEffect(() => {
    const hangUp = () => wsRef.current?.close();
    window.addEventListener("pagehide", hangUp);
    return () => window.removeEventListener("pagehide", hangUp);
  }, []);

  const setPause = useCallback((next: boolean) => {
    pauseRef.current = next;
    setPauseAsked(next);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: next ? "pause" : "resume" }));
    }
  }, []);

  const start = useCallback(async (target: string, mode = "recon") => {
    const previous = wsRef.current;
    wsRef.current = null;
    previous?.close();
    setPause(false);
    setState({ ...EMPTY, status: "running", target, mode });

    const receive = (e: RunEvent) => setState((s) => reduce(s, e));

    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ target, mode }),
      });
      if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
      const { run_id } = await res.json();
      setState((s) => ({ ...s, runId: run_id }));

      const proto = location.protocol === "https:" ? "wss" : "ws";
      const ws = new WebSocket(
        `${proto}://${location.host}/ws/run/${run_id}?target=${encodeURIComponent(target)}&mode=${mode}`
      );
      wsRef.current = ws;
      // Pause may have been pressed while the connection was still opening.
      ws.onopen = () => {
        if (pauseRef.current) ws.send(JSON.stringify({ action: "pause" }));
      };
      ws.onmessage = (m) => receive(JSON.parse(m.data));
      // onclose also follows every connection error. After a normal finish the
      // reducer ignores it, because the run is no longer "running".
      ws.onclose = () => {
        if (wsRef.current === ws) receive({ type: "disconnected" });
      };
    } catch (e) {
      receive({ type: "error", message: `Couldn't start the run: ${e instanceof Error ? e.message : e}` });
    }
  }, [setPause]);

  const pause = useCallback(() => setPause(true), [setPause]);
  const resume = useCallback(() => setPause(false), [setPause]);
  const paused = !!state.paused;

  return { state, paused, pausing: pauseAsked && !paused, start, pause, resume };
}

function reduce(s: RunState, e: RunEvent): RunState {
  switch (e.type) {
    case "run_started":
      return {
        ...s,
        backend: e.backend,
        model: e.model,
        driver: e.driver,
        lines: [
          ...s.lines,
          {
            kind: "system",
            text: `agent online · ${e.driver === "ai" ? "AI-driven" : "scripted"} · ${e.backend}:${e.model}`,
          },
        ],
      };
    case "plan":
      return { ...s, plan: e.steps };
    case "decision":
      return {
        ...s,
        lines: [
          ...s.lines,
          {
            kind: "system",
            text: e.choice === "DONE" ? `decided: goal met — ${e.reason}` : `decided: ${e.choice} — ${e.reason}`,
          },
        ],
      };
    case "node": {
      const nodes = s.nodes.some((n) => n.id === e.id)
        ? s.nodes.map((n) => (n.id === e.id ? { ...n, status: e.status, technique: e.technique, severity: e.severity } : n))
        : [...s.nodes, { id: e.id, label: e.label, kind: e.kind, technique: e.technique, status: e.status, severity: e.severity }];
      return { ...s, nodes };
    }
    case "edge":
      return s.edges.some((x) => x.source === e.source && x.target === e.target)
        ? s
        : { ...s, edges: [...s.edges, { source: e.source, target: e.target }] };
    case "node_status":
      return {
        ...s,
        nodes: s.nodes.map((n) => (n.id === e.id ? { ...n, status: e.status } : n)),
      };
    case "step_start":
      return {
        ...s,
        activeStep: e.step_id,
        lines: [...s.lines, { kind: "system", text: `▸ ${e.title}  [${e.technique}]` }],
      };
    case "thought": {
      const last = s.lines[s.lines.length - 1];
      if (last && last.kind === "thought") {
        const lines = s.lines.slice();
        lines[lines.length - 1] = { ...last, text: last.text + e.token };
        return { ...s, lines };
      }
      return { ...s, lines: [...s.lines, { kind: "thought", text: e.token }] };
    }
    case "command":
      return { ...s, lastCommand: e.text, lines: [...s.lines, { kind: "command", text: e.text }] };
    case "finding":
      return {
        ...s,
        findings: [
          ...s.findings,
          {
            id: e.id, title: e.title, severity: e.severity, technique: e.technique,
            evidence: e.evidence, remediation: e.remediation, endpoint: e.endpoint,
            cves: e.cves ?? [],
          },
        ],
      };
    case "observation":
      return {
        ...s,
        outputs: [
          ...s.outputs,
          {
            stepId: e.step_id,
            title: s.plan.find((p) => p.id === e.step_id)?.title ?? e.step_id,
            command: s.lastCommand ?? "",
            ok: e.ok,
            summary: e.summary,
            data: e.data_preview,
          },
        ],
        lines: [
          ...s.lines,
          {
            kind: "observation",
            ok: e.ok,
            text: `${e.ok ? "✓" : e.refused ? "⛔" : "✗"} ${e.summary}`,
          },
        ],
      };
    case "run_complete":
      return {
        ...s,
        status: e.status === "refused" ? "refused" : e.status === "error" ? "error" : "completed",
        summary: e.summary,
        findingsCount: e.findings_count,
        activeStep: undefined,
        lines: [...s.lines, { kind: "system", text: `■ ${e.summary}` }],
      };
    case "error":
      return {
        ...s,
        status: "error",
        summary: e.message,
        activeStep: undefined,
        lines: [...s.lines, { kind: "observation", ok: false, text: e.message }],
      };
    case "paused":
      return { ...s, paused: true };
    case "resumed":
      return { ...s, paused: false };
    case "disconnected":
      return s.status === "running"
        ? reduce(s, { type: "error", message: "Lost the connection to the backend before the run finished." })
        : s;
    default:
      return s;
  }
}

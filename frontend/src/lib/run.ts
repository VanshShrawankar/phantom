import { useCallback, useRef, useState } from "react";

export type RunEvent =
  | { type: "run_started"; run_id: string; target: string; mode: string; model: string; backend: string }
  | { type: "plan"; steps: PlanStep[] }
  | { type: "node"; id: string; label: string; kind: string; technique: string; status: string; severity?: string }
  | { type: "edge"; source: string; target: string }
  | { type: "node_status"; id: string; status: string }
  | { type: "step_start"; step_id: string; title: string; technique: string }
  | { type: "thought"; step_id: string; token: string }
  | { type: "command"; step_id: string; text: string }
  | { type: "observation"; step_id: string; ok: boolean; refused?: boolean; summary: string; data_preview?: unknown }
  | { type: "finding"; step_id: string; id: string; title: string; severity: string; technique: string; evidence: string; remediation: string; endpoint: string }
  | { type: "step_complete"; step_id: string; ok: boolean }
  | { type: "run_complete"; status: string; findings_count: number; summary: string; findings?: unknown[] }
  | { type: "error"; message: string };

export interface Finding {
  id: string;
  title: string;
  severity: string;
  technique: string;
  evidence: string;
  remediation: string;
  endpoint: string;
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

export interface RunState {
  status: "idle" | "running" | "completed" | "refused" | "error";
  backend?: string;
  model?: string;
  plan: PlanStep[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  lines: TermLine[];
  activeStep?: string;
  summary?: string;
  findingsCount: number;
  findings: Finding[];
}

const EMPTY: RunState = {
  status: "idle",
  plan: [],
  nodes: [],
  edges: [],
  lines: [],
  findingsCount: 0,
  findings: [],
};

export function useAgentRun() {
  const [state, setState] = useState<RunState>(EMPTY);
  const wsRef = useRef<WebSocket | null>(null);

  const start = useCallback(async (target: string, mode = "recon") => {
    wsRef.current?.close();
    setState({ ...EMPTY, status: "running" });

    const res = await fetch("/api/runs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ target, mode }),
    });
    const { run_id } = await res.json();
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(
      `${proto}://${location.host}/ws/run/${run_id}?target=${encodeURIComponent(target)}&mode=${mode}`
    );
    wsRef.current = ws;

    ws.onmessage = (m) => {
      const e: RunEvent = JSON.parse(m.data);
      setState((s) => reduce(s, e));
    };
    ws.onerror = () =>
      setState((s) => ({ ...s, status: s.status === "running" ? "error" : s.status }));
  }, []);

  const stop = useCallback(() => wsRef.current?.close(), []);
  return { state, start, stop };
}

function reduce(s: RunState, e: RunEvent): RunState {
  switch (e.type) {
    case "run_started":
      return {
        ...s,
        backend: e.backend,
        model: e.model,
        lines: [
          ...s.lines,
          { kind: "system", text: `agent online · ${e.backend}:${e.model} · target ${e.target}` },
        ],
      };
    case "plan":
      return { ...s, plan: e.steps };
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
      return { ...s, lines: [...s.lines, { kind: "command", text: e.text }] };
    case "finding":
      return {
        ...s,
        findings: [
          ...s.findings,
          {
            id: e.id, title: e.title, severity: e.severity, technique: e.technique,
            evidence: e.evidence, remediation: e.remediation, endpoint: e.endpoint,
          },
        ],
      };
    case "observation":
      return {
        ...s,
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
        status: e.status === "refused" ? "refused" : "completed",
        summary: e.summary,
        findingsCount: e.findings_count,
        activeStep: undefined,
        lines: [...s.lines, { kind: "system", text: `■ ${e.summary}` }],
      };
    case "error":
      return { ...s, status: "error", lines: [...s.lines, { kind: "observation", ok: false, text: e.message }] };
    default:
      return s;
  }
}

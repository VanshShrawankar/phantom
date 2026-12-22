import { useMemo } from "react";
import { motion } from "framer-motion";
import type { GraphNode, GraphEdge } from "../lib/run";

const KIND = {
  target: { c: "#e6edf3", r: 11 },
  recon: { c: "#22d3ee", r: 8 },
  weakness: { c: "#f5a623", r: 8 },
  exploit: { c: "#ff3b4e", r: 9 },
  escalation: { c: "#ff7849", r: 9 },
} as const;

// Left-to-right chain layout by BFS depth from the target node.
export default function RunGraph({
  nodes,
  edges,
}: {
  nodes: GraphNode[];
  edges: GraphEdge[];
}) {
  const W = 760;
  const H = 360;

  const pos = useMemo(() => {
    const depth: Record<string, number> = {};
    const root = nodes.find((n) => n.kind === "target")?.id ?? nodes[0]?.id;
    if (root) depth[root] = 0;
    // propagate depths along edges a few times
    for (let k = 0; k < nodes.length; k++) {
      for (const e of edges) {
        if (depth[e.source] !== undefined)
          depth[e.target] = Math.max(depth[e.target] ?? 0, depth[e.source] + 1);
      }
    }
    const byDepth: Record<number, string[]> = {};
    nodes.forEach((n) => {
      const d = depth[n.id] ?? 0;
      (byDepth[d] ||= []).push(n.id);
    });
    const maxDepth = Math.max(1, ...Object.keys(byDepth).map(Number));
    const p: Record<string, { x: number; y: number }> = {};
    Object.entries(byDepth).forEach(([d, ids]) => {
      const dn = Number(d);
      const x = 60 + (dn / maxDepth) * (W - 120);
      ids.forEach((id, i) => {
        const y = H / 2 + (i - (ids.length - 1) / 2) * 90;
        p[id] = { x, y };
      });
    });
    return p;
  }, [nodes, edges]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full">
      {edges.map((e, i) => {
        const a = pos[e.source];
        const b = pos[e.target];
        if (!a || !b) return null;
        const mid = (a.x + b.x) / 2;
        return (
          <motion.path
            key={i}
            d={`M ${a.x} ${a.y} C ${mid} ${a.y}, ${mid} ${b.y}, ${b.x} ${b.y}`}
            fill="none"
            stroke="rgba(34,211,238,0.35)"
            strokeWidth={1.5}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          />
        );
      })}
      {nodes.map((n) => {
        const p = pos[n.id];
        if (!p) return null;
        const style = KIND[n.kind as keyof typeof KIND] ?? KIND.recon;
        const active = n.status === "active";
        const failed = n.status === "failed";
        const SEV: Record<string, string> = {
          critical: "#ff3b4e", high: "#ff7849", medium: "#f5a623", low: "#22d3ee",
        };
        const color = failed
          ? "#ff3b4e"
          : n.kind === "weakness" && n.severity
            ? SEV[n.severity] ?? style.c
            : style.c;
        return (
          <g key={n.id}>
            {active && (
              <motion.circle
                cx={p.x}
                cy={p.y}
                r={style.r}
                fill="none"
                stroke="#00ff9c"
                strokeWidth={2}
                initial={{ scale: 1, opacity: 0.7 }}
                animate={{ scale: [1, 2.4], opacity: [0.7, 0] }}
                transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
                style={{ originX: `${p.x}px`, originY: `${p.y}px` }}
              />
            )}
            <motion.circle
              cx={p.x}
              cy={p.y}
              r={style.r}
              fill={active ? "#00ff9c" : color}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 18 }}
            />
            <text
              x={p.x}
              y={p.y - style.r - 7}
              textAnchor="middle"
              fontSize={10}
              fontFamily="JetBrains Mono, monospace"
              fill={active ? "#00ff9c" : "#e6edf3"}
            >
              {n.label.length > 24 ? n.label.slice(0, 22) + "…" : n.label}
            </text>
            {n.technique && (
              <text
                x={p.x}
                y={p.y + style.r + 14}
                textAnchor="middle"
                fontSize={8}
                fontFamily="JetBrains Mono, monospace"
                fill="#8b949e"
              >
                {n.technique.split(" ")[0]}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

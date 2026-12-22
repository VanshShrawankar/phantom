import { useMemo } from "react";
import { motion } from "framer-motion";
import type { SurfaceNode, SurfaceEdge } from "../lib/recon";

const KIND_COLOR: Record<string, string> = {
  domain: "#00ff9c",
  host: "#22d3ee",
  subdomain: "#22d3ee",
  nameserver: "#f5a623",
  mailserver: "#f5a623",
  asn: "#8b949e",
  tech: "#ff7849",
};

// Radial layout: root in the center, everything else on rings by kind.
export default function SurfaceMap({
  nodes,
  edges,
}: {
  nodes: SurfaceNode[];
  edges: SurfaceEdge[];
}) {
  const W = 640;
  const H = 420;
  const cx = W / 2;
  const cy = H / 2;

  const positions = useMemo(() => {
    const pos: Record<string, { x: number; y: number }> = {};
    const root = nodes.find((n) => n.kind === "domain");
    if (root) pos[root.id] = { x: cx, y: cy };
    const others = nodes.filter((n) => n.kind !== "domain");
    others.forEach((n, i) => {
      const angle = (i / Math.max(others.length, 1)) * Math.PI * 2;
      const radius = 110 + ((i % 3) * 55);
      pos[n.id] = {
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius,
      };
    });
    return pos;
  }, [nodes]);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-[420px] w-full">
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(0,255,156,0.25)" />
          <stop offset="100%" stopColor="rgba(0,255,156,0)" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r={150} fill="url(#glow)" />
      {edges.map((e: SurfaceEdge, i) => {
        const a = positions[e.source];
        const b = positions[e.target];
        if (!a || !b) return null;
        return (
          <motion.line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="rgba(139,148,163,0.3)"
            strokeWidth={1}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, delay: 0.1 + i * 0.015 }}
          />
        );
      })}
      {nodes.map((n, i) => {
        const p = positions[n.id];
        if (!p) return null;
        const color = KIND_COLOR[n.kind] ?? "#8b949e";
        const isRoot = n.kind === "domain";
        return (
          <motion.g
            key={n.id}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 + i * 0.02, type: "spring", stiffness: 260, damping: 20 }}
          >
            <circle cx={p.x} cy={p.y} r={isRoot ? 9 : 5} fill={color} />
            <circle
              cx={p.x}
              cy={p.y}
              r={isRoot ? 9 : 5}
              fill="none"
              stroke={color}
              strokeOpacity={0.4}
              strokeWidth={isRoot ? 6 : 3}
            />
            <text
              x={p.x}
              y={p.y - (isRoot ? 14 : 10)}
              textAnchor="middle"
              fontSize={isRoot ? 11 : 9}
              fontFamily="JetBrains Mono, monospace"
              fill={isRoot ? "#e6edf3" : "#8b949e"}
            >
              {n.label.length > 22 ? n.label.slice(0, 20) + "…" : n.label}
            </text>
          </motion.g>
        );
      })}
    </svg>
  );
}

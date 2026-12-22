import { NavLink } from "react-router-dom";
import { motion } from "framer-motion";
import { fade } from "../lib/motion";

const NAV = [
  { to: "/", label: "Command Center", icon: "◈", phase: "" },
  { to: "/run", label: "Agent Run", icon: "⚡", phase: "P2" },
  { to: "/scope", label: "Target & Scope", icon: "🛡", phase: "" },
  { to: "/recon", label: "Recon / OSINT", icon: "📡", phase: "P1" },
  { to: "/arsenal", label: "Tool Arsenal", icon: "🧰", phase: "P3" },
  { to: "/benchmark", label: "Benchmark", icon: "📊", phase: "P7" },
  { to: "/reports", label: "Reports", icon: "📄", phase: "P8" },
  { to: "/mentor", label: "AI Mentor", icon: "🧠", phase: "P8" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="bg-grid min-h-screen">
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="hidden w-64 shrink-0 border-r border-line p-4 md:block">
          <div className="mb-8 flex items-center gap-2 px-2">
            <span className="text-2xl text-green-neon drop-shadow-[0_0_8px_rgba(0,255,156,0.6)]">
              ⬡
            </span>
            <div>
              <div className="font-mono text-lg font-semibold tracking-widest text-ink">
                PHANTOM
              </div>
              <div className="text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                AI Red-Team
              </div>
            </div>
          </div>
          <nav className="space-y-1">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === "/"}
                className={({ isActive }) =>
                  [
                    "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-all",
                    isActive
                      ? "bg-cyan-neon/10 text-cyan-neon shadow-glow"
                      : "text-ink-muted hover:bg-white/5 hover:text-ink",
                  ].join(" ")
                }
              >
                <span className="w-4 text-center">{n.icon}</span>
                <span className="flex-1">{n.label}</span>
                {n.phase && (
                  <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] font-medium text-ink-muted">
                    {n.phase}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
          <div className="mt-8 rounded-lg border border-danger/30 bg-danger/5 p-3 text-[11px] leading-relaxed text-ink-muted">
            <span className="font-mono text-danger">● AUTHORIZED USE ONLY</span>
            <br />
            Active actions run only against the local lab allowlist.
          </div>
        </aside>

        {/* Main */}
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-line px-6 py-3">
            <div className="font-mono text-xs uppercase tracking-[0.25em] text-ink-muted">
              Cyber Command Center
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-green-neon shadow-glow-green" />
              <span className="font-mono text-ink-muted">scope lock engaged</span>
            </div>
          </header>
          <motion.div
            variants={fade}
            initial="hidden"
            animate="show"
            className="flex-1 overflow-auto p-6"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

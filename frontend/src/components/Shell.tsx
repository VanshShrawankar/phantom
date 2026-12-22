import { NavLink, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { fade } from "../lib/motion";

const NAV = [
  { to: "/", label: "Command Center", icon: "◈" },
  { to: "/run", label: "Agent Run", icon: "⚡" },
  { to: "/scope", label: "Target & Scope", icon: "⛨" },
  { to: "/recon", label: "Recon / OSINT", icon: "✸" },
  { to: "/arsenal", label: "Tool Arsenal", icon: "❖" },
  { to: "/benchmark", label: "Benchmark", icon: "▦" },
  { to: "/reports", label: "Reports", icon: "▤" },
  { to: "/mentor", label: "AI Mentor", icon: "✦" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const loc = useLocation();
  return (
    <div className="bg-grid min-h-screen">
      <div className="relative z-10 flex min-h-screen">
        {/* Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line/70 p-4 md:flex">
          <div className="mb-8 flex items-center gap-2.5 px-2">
            <span className="text-2xl text-green-neon drop-shadow-[0_0_10px_rgba(0,255,156,0.7)]">
              ⬡
            </span>
            <div>
              <div className="font-mono text-lg font-semibold tracking-[0.2em] text-ink">
                PHANTOM
              </div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-ink-muted">
                AI Red-Team
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {NAV.map((n) => {
              const active = n.to === "/" ? loc.pathname === "/" : loc.pathname.startsWith(n.to);
              return (
                <NavLink key={n.to} to={n.to} end={n.to === "/"}>
                  <div className="group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors">
                    {active && (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded-lg border border-cyan-neon/30 bg-cyan-neon/10 shadow-glow"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      />
                    )}
                    <span
                      className={`relative w-4 text-center ${
                        active ? "text-cyan-neon" : "text-ink-muted group-hover:text-ink"
                      }`}
                    >
                      {n.icon}
                    </span>
                    <span
                      className={`relative flex-1 ${
                        active ? "text-cyan-neon" : "text-ink-muted group-hover:text-ink"
                      }`}
                    >
                      {n.label}
                    </span>
                  </div>
                </NavLink>
              );
            })}
          </nav>

          <div className="mt-auto rounded-lg border border-danger/30 bg-danger/5 p-3 text-[11px] leading-relaxed text-ink-muted">
            <span className="font-mono text-danger">● AUTHORIZED USE ONLY</span>
            <br />
            Active actions run only against the local lab allowlist.
          </div>
        </aside>

        {/* Main */}
        <main className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line/70 bg-bg/70 px-4 py-3 backdrop-blur-xl sm:px-6">
            <div className="flex items-center gap-2 md:hidden">
              <span className="text-lg text-green-neon">⬡</span>
              <span className="font-mono text-sm font-semibold tracking-widest">PHANTOM</span>
            </div>
            <div className="hidden font-mono text-xs uppercase tracking-[0.25em] text-ink-muted md:block">
              Cyber Command Center
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-green-neon shadow-glow-green" />
              <span className="font-mono text-ink-muted">scope lock engaged</span>
            </div>
          </header>

          {/* Mobile nav */}
          <nav className="flex gap-1 overflow-x-auto border-b border-line/70 px-3 py-2 md:hidden">
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.to === "/"}
                className={({ isActive }) =>
                  `shrink-0 rounded-md px-2.5 py-1 font-mono text-[11px] ${
                    isActive ? "bg-cyan-neon/10 text-cyan-neon" : "text-ink-muted"
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>

          <motion.div
            key={loc.pathname}
            variants={fade}
            initial="hidden"
            animate="show"
            className="flex-1 overflow-auto p-4 sm:p-6"
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  );
}

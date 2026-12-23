import { useEffect, useRef, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { rise, spring, EASE } from "../lib/motion";
import { LAB_TARGETS, targetLabel } from "../lib/targets";
import { useRun } from "../state/RunProvider";
import { palette } from "../theme/palette";
import { Pulse } from "./ui/Badge";
import Drawer from "./ui/Drawer";
import Icon, { type IconName } from "./ui/Icon";
import Logo from "./ui/Logo";

interface NavEntry {
  to: string;
  label: string;
  icon: IconName;
}

const NAV: NavEntry[] = [
  { to: "/", label: "Overview", icon: "home" },
  { to: "/attack", label: "Recon & Attack Path", icon: "path" },
  { to: "/findings", label: "Findings", icon: "bug" },
  { to: "/arsenal", label: "Tool Arsenal", icon: "tools" },
  { to: "/mentor", label: "AI Mentor", icon: "chat" },
];
const MORE: NavEntry[] = [
  { to: "/reports", label: "Reports", icon: "report" },
  { to: "/benchmark", label: "Benchmark", icon: "chart" },
  { to: "/scope", label: "Safety & scope", icon: "shield" },
];

export default function Shell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const { health } = useRun();
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    setMenu(false);
  }, [pathname]);

  const here = [...NAV, ...MORE].find((n) => n.to === pathname);

  return (
    <div className="min-h-screen lg:pl-[256px]">
      <div className="backdrop" />

      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[256px] overflow-y-auto border-r border-line bg-surface/60 p-5 backdrop-blur-xl lg:block">
        <Sidebar group="side" />
      </aside>
      <Drawer open={menu} onClose={() => setMenu(false)} label="Menu" side="left">
        <Sidebar group="drawer" />
      </Drawer>

      <header className="sticky top-0 z-30 border-b border-line bg-canvas/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center gap-3 px-5 sm:px-10">
          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setMenu(true)}
            className="-ml-1 rounded-xl border border-line bg-white/[0.05] p-2 lg:hidden"
          >
            <Icon name="menu" className="h-5 w-5" />
          </button>
          <span className="hidden truncate text-[14px] font-medium text-ink-soft sm:block">{here?.label}</span>
          <div className="ml-auto flex items-center gap-2.5">
            <ScanStatus />
            <TargetSwitcher />
          </div>
        </div>
      </header>

      <motion.main
        key={pathname}
        variants={rise}
        initial="hidden"
        animate="show"
        className="mx-auto w-full max-w-[1360px] px-5 pb-20 pt-10 sm:px-10 sm:pt-12"
      >
        {health === null && (
          <p role="alert" className="mb-8 flex gap-3 rounded-card border border-crit/30 bg-crit/10 px-5 py-4 text-[15px]">
            <Icon name="alert" className="mt-0.5 h-5 w-5 text-crit" />
            Phantom's backend isn't responding, so nothing can load or run. Start it, then refresh this page.
          </p>
        )}
        {children}
      </motion.main>
    </div>
  );
}

function Sidebar({ group }: { group: string }) {
  const { health, live, paused } = useRun();
  return (
    <div className="flex min-h-full flex-col">
      <NavLink to="/" className="mb-9 ml-1.5 mt-1 flex items-center gap-3.5 self-start text-[19px] font-semibold tracking-[-0.03em]">
        <Logo live={live && !paused} />
        Phantom
      </NavLink>
      <nav aria-label="Main" className="space-y-1">
        {NAV.map((n) => (
          <NavItem key={n.to} {...n} group={group} />
        ))}
        <div className="!mb-2 !mt-8 px-3 text-[13px] text-ink-soft">More</div>
        {MORE.map((n) => (
          <NavItem key={n.to} {...n} group={group} />
        ))}
      </nav>
      <div className="mt-auto pt-10">
        <div className="rounded-control border border-line bg-white/[0.03] p-4 text-[13px] leading-relaxed text-ink-soft">
          {health && (
            <div className={`mb-1 flex items-center gap-2 font-medium ${health.scope_lock ? "text-ink" : "text-crit"}`}>
              <Icon name="shield" className={`h-4 w-4 ${health.scope_lock ? "text-ok" : ""}`} />
              Scope lock {health.scope_lock ? "on" : "off"}
            </div>
          )}
          Authorized use only. Active tests run only against your lab allowlist.
        </div>
      </div>
    </div>
  );
}

function NavItem({ to, label, icon, group }: NavEntry & { group: string }) {
  const { run } = useRun();
  return (
    <NavLink
      to={to}
      end={to === "/"}
      className={({ isActive }) =>
        `relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium ${
          isActive ? "text-ink" : "text-ink-soft hover:bg-white/[0.04] hover:text-ink"
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId={`nav-${group}`}
              transition={spring}
              className="absolute inset-0 rounded-xl border border-accent/30 bg-gradient-to-r from-accent/25 to-iris/[0.08] shadow-[0_0_28px_-10px_rgba(139,92,246,0.8)]"
            />
          )}
          <Icon name={icon} className={`relative h-[18px] w-[18px] ${isActive ? "text-accent-soft" : ""}`} />
          <span className="relative whitespace-nowrap">{label}</span>
          {to === "/findings" && run.findings.length > 0 && (
            <span className="relative ml-auto text-[13px] tabular-nums text-ink-soft">{run.findings.length}</span>
          )}
        </>
      )}
    </NavLink>
  );
}

function ScanStatus() {
  const { run, live, paused, health } = useRun();
  const active = live && !paused;
  const [label, color] =
    health === null
      ? ["Offline", palette.crit]
      : live
        ? paused
          ? ["Paused", palette.warn]
          : ["Scanning", palette.accent]
        : run.status === "completed"
          ? ["Done", palette.ok]
          : run.status === "refused"
            ? ["Blocked", palette.crit]
            : run.status === "error"
              ? ["Stopped", palette.crit]
              : ["Ready", palette.inkSoft];
  return (
    <span
      role="status"
      className={`flex h-9 items-center gap-2.5 rounded-xl border px-3 text-[14px] ${
        active ? "border-accent/50 bg-accent/15 text-ink shadow-aura" : "border-line text-ink-soft"
      }`}
    >
      <Pulse color={color} live={active} />
      {label}
    </span>
  );
}

function TargetSwitcher() {
  const { target, setTarget, live } = useRun();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("focusin", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("focusin", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Target: ${targetLabel(target)}`}
        disabled={live}
        title={live ? "You can switch target when this scan finishes" : "Switch target"}
        onClick={() => setOpen(!open)}
        className="flex h-9 items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-white/[0.05] px-3 text-[14px] font-medium hover:bg-white/[0.08] disabled:opacity-60"
      >
        <Icon name="target" className="h-4 w-4 text-accent-soft" />
        {targetLabel(target)}
        <Icon name="chevron" className="h-3.5 w-3.5 text-ink-soft" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            transition={{ duration: 0.22, ease: EASE }}
            className="absolute right-0 top-full z-50 mt-2 min-w-[240px] rounded-control border border-white/10 bg-raised p-1.5 shadow-pop"
          >
            {LAB_TARGETS.map((t) => (
              <button
                key={t.target}
                type="button"
                aria-pressed={t.target === target}
                onClick={() => {
                  setTarget(t.target);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-6 rounded-[10px] px-3.5 py-2.5 text-left hover:bg-white/[0.07]"
              >
                <span>
                  <span className="block text-[15px] font-medium">{t.label}</span>
                  <span className="font-mono text-[12px] text-ink-soft">{t.target.replace("http://", "")}</span>
                </span>
                {t.target === target && <Icon name="check" className="ml-auto h-4 w-4 text-accent-soft" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

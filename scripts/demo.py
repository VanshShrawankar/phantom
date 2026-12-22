#!/usr/bin/env python3
"""PHANTOM end-to-end demo: the agent solves a Juice Shop challenge live.

Runs the full autonomous chain (recon -> scan -> exploit -> post-exploitation)
against the authorized local lab and narrates each step in plain language, then
generates a PDF report. Reproducible: same lab + same agent => same story.

Usage (lab must be up: docker compose -f lab/docker-compose.yml up -d):
    python scripts/demo.py [--target http://localhost:3000] [--mode exploit]
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.agent.core import run_agent  # noqa: E402
from backend.reports import pdf  # noqa: E402

C = {
    "cyan": "\033[96m", "green": "\033[92m", "red": "\033[91m",
    "yellow": "\033[93m", "dim": "\033[2m", "bold": "\033[1m", "end": "\033[0m",
}


def c(text: str, color: str) -> str:
    return f"{C[color]}{text}{C['end']}"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--target", default="http://localhost:3000")
    ap.add_argument("--mode", default="exploit", choices=["recon", "scan", "exploit"])
    ap.add_argument("--no-report", action="store_true")
    args = ap.parse_args()

    print()
    print(c("  ⬡ PHANTOM — Autonomous AI Red-Team · Live Demo", "bold"))
    print(c("  Authorized lab target only. Scope engine gates every action.", "dim"))
    print(c("  " + "─" * 58, "dim"))
    print(f"  target: {c(args.target, 'cyan')}   mode: {c(args.mode, 'cyan')}")
    print()

    findings: list[dict] = []
    final = {}
    for ev in run_agent("demo", args.target, args.mode):
        t = ev["type"]
        if t == "run_started":
            print(c(f"  ▸ agent online · {ev['backend']}:{ev['model']}", "dim"))
        elif t == "plan":
            print(c(f"  ▸ planned {len(ev['steps'])} steps:", "yellow"))
            for s in ev["steps"]:
                print(f"      {s['id']}  {s['title']}  {c('['+s['technique']+']', 'dim')}")
            print()
        elif t == "step_start":
            print(c(f"  ◆ {ev['title']}  [{ev['technique']}]", "bold"))
        elif t == "command":
            print(c(f"      {ev['text']}", "cyan"))
        elif t == "observation":
            mark = c("✓", "green") if ev["ok"] else c("⛔" if ev.get("refused") else "✗", "red")
            print(f"      {mark} {ev['summary']}")
        elif t == "finding":
            sev = ev["severity"]
            col = {"critical": "red", "high": "red", "medium": "yellow"}.get(sev, "dim")
            print(f"        {c('● '+sev.upper(), col)}  {ev['title']}")
            findings.append(ev)
        elif t == "thought" and ev.get("token", "").strip().startswith("[self-correct]"):
            print(c(f"      ↻ {ev['token'].strip()}", "yellow"))
        elif t == "run_complete":
            final = ev
            time.sleep(0.1)

    print()
    print(c("  " + "─" * 58, "dim"))
    status = final.get("status", "completed")
    scol = "green" if status == "completed" else "red"
    print(f"  {c('■ '+status.upper(), scol)} — {final.get('summary','')}")
    crit = sum(1 for f in findings if f["severity"] in ("critical", "high"))
    print(f"  findings: {len(findings)} total, {c(str(crit)+' high/critical', 'red')}")

    if not args.no_report and status != "refused":
        run = {
            "run_id": "demo", "target": args.target, "mode": args.mode,
            "status": status, "model": final.get("model", ""),
            "data": {"summary": final.get("summary", ""),
                     "findings": final.get("findings", findings), "chain": []},
        }
        out = Path(__file__).resolve().parent.parent / "data" / "demo-report.pdf"
        out.write_bytes(pdf.build_run_report(run))
        print(f"  report: {c(str(out), 'cyan')}")
    print()
    return 0 if status != "refused" else 1


if __name__ == "__main__":
    raise SystemExit(main())

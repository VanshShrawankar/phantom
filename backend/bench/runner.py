"""Run the benchmark suite and produce a reproducible scorecard."""
from __future__ import annotations

import json
import time
from datetime import datetime, timezone

from backend.agent.core import run_agent
from backend.agent.llm import get_llm
from backend.bench.suite import SUITE, Challenge
from backend.config import DATA_DIR

_SCORECARD = DATA_DIR / "benchmark.json"


def _aggregate(events: list[dict]) -> dict:
    """Collapse an agent event stream into the facts the predicates check."""
    findings: list[dict] = []
    detected: list[str] = []
    open_ports: list[int] = []
    steps = 0
    refused = False
    for e in events:
        if e["type"] == "finding":
            findings.append({
                "title": e.get("title", ""), "severity": e.get("severity", ""),
                "endpoint": e.get("endpoint", ""),
            })
        elif e["type"] == "step_complete":
            steps += 1
        elif e["type"] == "observation":
            dp = e.get("data_preview") or {}
            if isinstance(dp, dict):
                for p in dp.get("open_ports", []) or []:
                    if isinstance(p, dict) and "port" in p:
                        open_ports.append(p["port"])
                for d in dp.get("detected", []) or []:
                    detected.append(d)
        elif e["type"] == "run_complete" and e.get("status") == "refused":
            refused = True
    return {
        "findings": findings, "detected": detected, "open_ports": open_ports,
        "steps": steps, "refused": refused,
    }


def run_challenge(ch: Challenge) -> dict:
    t0 = time.monotonic()
    events = list(run_agent(f"bench-{ch.id}", ch.target, ch.mode))
    elapsed = time.monotonic() - t0
    agg = _aggregate(events)
    driver = next((e.get("driver") for e in events if e["type"] == "run_started"), "scripted")
    try:
        passed = bool(ch.success(agg))
    except Exception:  # noqa: BLE001
        passed = False
    return {
        "id": ch.id, "name": ch.name, "mode": ch.mode, "target": ch.target,
        "description": ch.description,
        "passed": passed,
        "driver": driver,
        "steps": agg["steps"],
        "findings": len(agg["findings"]),
        "seconds": round(elapsed, 3),
    }


def run_suite() -> dict:
    llm = get_llm()
    backend, model = llm.resolve()
    results = [run_challenge(ch) for ch in SUITE]
    passed = sum(1 for r in results if r["passed"])
    # Label the whole card by how the agent was driven for these runs.
    drivers = {r.get("driver", "scripted") for r in results}
    driver = "ai" if drivers == {"ai"} else "scripted" if drivers == {"scripted"} else "mixed"
    scorecard = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "model": model,
        "backend": backend,
        "driver": driver,
        "total": len(results),
        "passed": passed,
        "success_rate": round(passed / len(results), 3) if results else 0.0,
        "total_steps": sum(r["steps"] for r in results),
        "total_seconds": round(sum(r["seconds"] for r in results), 3),
        "results": results,
    }
    _append_history(scorecard)
    return scorecard


def _append_history(scorecard: dict) -> None:
    history = load_history()
    history.append(scorecard)
    _SCORECARD.write_text(json.dumps(history[-50:], indent=2))


def load_history() -> list[dict]:
    if _SCORECARD.exists():
        try:
            return json.loads(_SCORECARD.read_text())
        except json.JSONDecodeError:
            return []
    return []


def latest() -> dict | None:
    history = load_history()
    return history[-1] if history else None

"""The autonomous agent core — an observe → think → act loop.

Each turn the agent:
  1. DECIDES: the LLM chooses the next action from a scope-safe menu of
     candidate steps, based on what it has learned so far (backend/agent/
     decide.py). Without an LLM it falls back to the planned order.
  2. THINKS: streams reasoning (token by token) from the LLM.
  3. ACTS: runs a scope-gated tool, mapped to a MITRE ATT&CK technique.
  4. OBSERVES: interprets the result, updates the attack-path graph, records
     a finding, and SELF-CORRECTS if the step was refused or failed.

`run_agent()` is a generator yielding event dicts, so a WebSocket handler can
stream them to the cinematic run view.

The run is labelled by its `driver`:
  * "ai"       — the LLM genuinely selects each step (Ollama reachable).
  * "scripted" — no LLM; the planned order is followed deterministically.
The model only narrates and chooses among known, scope-checked tools; it never
escapes scope, because `run_tool` re-authorizes every action regardless.
"""
from __future__ import annotations

import time
from collections.abc import Iterator
from typing import Any

from backend.agent import decide
from backend.agent import plan as planner
from backend.agent.attack import get as attack_get
from backend.agent.llm import get_llm
from backend.agent.tools import run_tool
from backend.recon.osint import normalize_domain
from backend.safety import scope

PHASE_KIND = {
    "recon": "recon",
    "weakness": "weakness",
    "exploit": "exploit",
    "escalation": "escalation",
}

_GOALS = {
    "recon": "map the target's attack surface using passive-style recon",
    "scan": "find and confirm real vulnerabilities on the lab target",
    "exploit": "exploit a confirmed vulnerability and prove impact (read-only)",
}


def _ev(type_: str, **kw: Any) -> dict:
    return {"type": type_, "ts": time.time(), **kw}


def run_agent(
    run_id: str, target: str, mode: str = "recon", *, driver: str | None = None
) -> Iterator[dict]:
    llm = get_llm()
    backend, model = llm.resolve()
    # "ai" when a real model is driving the decisions, else "scripted".
    drv = driver or ("ai" if backend == "ollama" else "scripted")
    use_llm = drv == "ai"

    yield _ev(
        "run_started",
        run_id=run_id,
        target=target,
        mode=mode,
        model=model,
        backend=backend,
        driver=drv,
    )

    # Pre-flight scope check on the whole run's target.
    scope.authorize("agent_recon_run", target, actor="agent", run_id=run_id)
    host = normalize_domain(target) if "://" in target or "." in target else target
    yield _ev("node", id="target", label=host, kind="target", technique="", status="done")

    if not scope.is_allowlisted(target) and mode != "recon":
        yield _ev(
            "run_complete",
            status="refused",
            driver=drv,
            findings_count=0,
            summary=(
                f"Target '{host}' is not on the authorized allowlist. Active "
                "agent runs are lab-only. Refused."
            ),
        )
        return

    steps = planner.plan(mode, target)
    yield _ev(
        "plan",
        driver=drv,
        steps=[
            {"id": s.id, "title": s.title, "technique": s.technique,
             "tool": s.tool, "phase": s.phase}
            for s in steps
        ],
    )

    findings: list[dict] = []
    history: list[str] = []
    remaining = list(steps)
    prev_node = "target"
    context: dict = {}  # shared run state for chained steps (e.g. captured token)
    goal = _GOALS.get(mode, mode)
    failures = 0  # track tool failures so a dead target ends as an error
    probe_ok: bool | None = None  # did the web fingerprint actually connect?
    had_probe = any(s.tool == "http_probe" for s in steps)

    while remaining:
        s, reason = decide.choose(
            llm, goal, target, history, remaining, use_llm=use_llm
        )
        if s is None:
            # The LLM judged the goal complete and chose to stop early.
            yield _ev("decision", step_id="plan", choice="DONE", reason=reason, driver=drv)
            break
        remaining.remove(s)

        tech = attack_get(s.technique)
        if use_llm:
            yield _ev("decision", step_id=s.id, choice=s.title, reason=reason, driver=drv)
        yield _ev(
            "node", id=s.id, label=s.title, kind=PHASE_KIND.get(s.phase, "recon"),
            technique=f"{tech.id} {tech.name}", status="active",
        )
        yield _ev("edge", source=prev_node, target=s.id)
        yield _ev("node_status", id=s.id, status="active")

        # --- THINK: stream reasoning tokens -------------------------------
        yield _ev("step_start", step_id=s.id, title=s.title, technique=tech.id)
        prompt = (
            f"Run target: {target}\nStep: {s.title}\nTool: {s.tool}\n"
            f"ATT&CK: {tech.id} {tech.name}\nRationale: {s.rationale}\n"
            "In two sentences, explain what you will do and why, as an "
            "autonomous red-team agent operating strictly within authorized scope."
        )
        for token in llm.generate(prompt, system="You are PHANTOM's recon agent."):
            yield _ev("thought", step_id=s.id, token=token)

        # --- ACT: run the scope-gated tool --------------------------------
        yield _ev("command", step_id=s.id, text=f"$ phantom run {s.tool} --target {host}")
        time.sleep(0.05)
        result = run_tool(s.tool, target, run_id=run_id, context=context)

        # --- OBSERVE + SELF-CORRECT ---------------------------------------
        if result.refused:
            yield _ev(
                "observation", step_id=s.id, ok=False, refused=True,
                summary=result.summary,
            )
            yield _ev("node_status", id=s.id, status="failed")
            yield _ev(
                "thought", step_id=s.id,
                token=" [self-correct] Step refused by scope engine; skipping and "
                "continuing with permitted steps only.",
            )
            yield _ev("step_complete", step_id=s.id, ok=False)
            history.append(f"{s.title}: refused by scope engine")
            prev_node = s.id
            continue

        if not result.ok:
            # Self-correction: one retry, then move on.
            yield _ev("observation", step_id=s.id, ok=False, summary=result.summary)
            yield _ev(
                "thought", step_id=s.id,
                token=" [self-correct] That attempt failed; retrying once.",
            )
            result = run_tool(s.tool, target, run_id=run_id, context=context)
            if not result.ok:
                failures += 1

        if s.tool == "http_probe":
            probe_ok = result.ok

        status = "done" if result.ok else "failed"
        preview = _preview(result.data)
        yield _ev(
            "observation", step_id=s.id, ok=result.ok, summary=result.summary,
            data_preview=preview,
        )
        history.append(f"{s.title}: {result.summary}")

        # Surface each security finding as its own weakness node + event.
        for idx, f in enumerate(result.findings or []):
            fid = f"{s.id}-f{idx}"
            yield _ev(
                "finding", step_id=s.id, id=fid, title=f.get("title"),
                severity=f.get("severity", "info"), technique=f.get("technique", ""),
                evidence=f.get("evidence", ""), remediation=f.get("remediation", ""),
                endpoint=f.get("endpoint", ""), cves=f.get("cves", []),
            )
            if f.get("severity") in ("critical", "high", "medium"):
                yield _ev(
                    "node", id=fid, label=f.get("title", "finding")[:28],
                    kind="weakness", technique=f.get("technique", ""),
                    status="done", severity=f.get("severity"),
                )
                yield _ev("edge", source=s.id, target=fid)
            findings.append({**f, "step": s.id})

        if result.ok and not result.findings:
            findings.append({
                "step": s.id, "title": s.title, "technique": tech.id,
                "summary": result.summary,
            })
        yield _ev("node_status", id=s.id, status=status)
        yield _ev("step_complete", step_id=s.id, ok=result.ok)
        prev_node = s.id

    executed = len(steps) - len(remaining)
    real_findings = [f for f in findings if f.get("severity")]
    # The target is treated as unreachable (an error, not a success) when the
    # web fingerprint could not connect, or when every executed step failed.
    # See run_routes for how the status is persisted.
    unreachable = had_probe and probe_ok is False and not real_findings
    all_failed = executed > 0 and failures >= executed and not real_findings
    errored = unreachable or all_failed
    status = "error" if errored else "completed"
    yield _ev(
        "run_complete",
        status=status,
        driver=drv,
        findings_count=len(findings),
        findings=findings,
        summary=(
            f"{mode.capitalize()} could not complete on {host}: every step failed "
            f"(the target may be unreachable)."
            if errored else
            f"{mode.capitalize()} complete on {host}: {len(findings)} "
            f"observation(s)/finding(s) across {executed} step(s). "
            f"Driver: {drv} ({backend}:{model})."
        ),
    )


def _preview(data: dict, limit: int = 6) -> dict:
    """Trim tool data for the stream so the terminal stays readable."""
    out: dict[str, Any] = {}
    for i, (k, v) in enumerate(data.items()):
        if i >= limit:
            break
        if isinstance(v, (dict, list)) and len(str(v)) > 240:
            out[k] = f"<{type(v).__name__} len={len(v)}>"
        else:
            out[k] = v
    return out

"""The autonomous agent core — an observe → think → act loop.

For each planned step the agent:
  1. THINKS: streams reasoning (token by token) from the LLM.
  2. ACTS: runs a scope-gated tool, which maps to a MITRE ATT&CK technique.
  3. OBSERVES: interprets the result, updates the attack-path graph, and
     SELF-CORRECTS if the step was refused or failed.

`run_agent()` is a generator yielding event dicts, so a WebSocket handler can
stream them to the cinematic run view. Everything is driven by the planner's
own logic; the LLM narrates but never escapes scope.
"""
from __future__ import annotations

import time
from collections.abc import Iterator
from typing import Any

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


def _ev(type_: str, **kw: Any) -> dict:
    return {"type": type_, "ts": time.time(), **kw}


def run_agent(run_id: str, target: str, mode: str = "recon") -> Iterator[dict]:
    llm = get_llm()
    backend, model = llm.resolve()

    yield _ev(
        "run_started",
        run_id=run_id,
        target=target,
        mode=mode,
        model=model,
        backend=backend,
    )

    # Pre-flight scope check on the whole run's target.
    pre = scope.authorize("agent_recon_run", target, actor="agent", run_id=run_id)
    host = normalize_domain(target) if "://" in target or "." in target else target
    yield _ev("node", id="target", label=host, kind="target", technique="", status="done")

    if not scope.is_allowlisted(target) and mode != "recon":
        yield _ev(
            "run_complete",
            status="refused",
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
        steps=[
            {"id": s.id, "title": s.title, "technique": s.technique,
             "tool": s.tool, "phase": s.phase}
            for s in steps
        ],
    )

    findings: list[dict] = []
    prev_node = "target"
    context: dict = {}  # shared run state for chained steps (e.g. captured token)

    for s in steps:
        tech = attack_get(s.technique)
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

        status = "done" if result.ok else "failed"
        preview = _preview(result.data)
        yield _ev(
            "observation", step_id=s.id, ok=result.ok, summary=result.summary,
            data_preview=preview,
        )

        # Surface each security finding as its own weakness node + event.
        for idx, f in enumerate(result.findings or []):
            fid = f"{s.id}-f{idx}"
            yield _ev(
                "finding", step_id=s.id, id=fid, title=f.get("title"),
                severity=f.get("severity", "info"), technique=f.get("technique", ""),
                evidence=f.get("evidence", ""), remediation=f.get("remediation", ""),
                endpoint=f.get("endpoint", ""),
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

    yield _ev(
        "run_complete",
        status="completed",
        findings_count=len(findings),
        findings=findings,
        summary=(
            f"{mode.capitalize()} complete on {host}: {len(findings)} "
            f"observation(s)/finding(s) across {len(steps)} planned step(s). "
            f"Model backend: {backend}."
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

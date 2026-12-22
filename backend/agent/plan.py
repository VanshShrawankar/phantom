"""The planner sub-agent. Produces an ordered list of steps for a run.

In Phase 2 a 'recon' run plans reconnaissance only. The plan is deterministic
and scope-aware (so the live view is reproducible); the LLM is used to narrate
the reasoning, not to invent unsafe steps. Later phases extend the catalog with
scanning and exploitation steps (gated behind the allowlist + your go-ahead).
"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class Step:
    id: str
    title: str
    tool: str
    technique: str
    phase: str  # recon | weakness | exploit | escalation
    rationale: str
    data: dict = field(default_factory=dict)


def plan_recon(target: str) -> list[Step]:
    return [
        Step(
            "s1", "Confirm scope & resolve target", "dns_enum", "T1590.002",
            "recon",
            "Before anything, verify the target is authorized and resolve its "
            "DNS so we know what we're looking at.",
        ),
        Step(
            "s2", "Fingerprint the web service", "http_probe", "T1592", "recon",
            "Fetch the homepage and known endpoints to identify the application "
            "and server.",
        ),
        Step(
            "s3", "Map reachable endpoints", "endpoint_enum", "T1592", "recon",
            "Enumerate a small set of known paths to sketch the attack surface "
            "(no brute force yet — that is a later, gated step).",
        ),
    ]


def plan(mode: str, target: str) -> list[Step]:
    if mode == "recon":
        return plan_recon(target)
    # Future modes (scan, exploit) added in later phases.
    return plan_recon(target)

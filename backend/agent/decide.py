"""LLM-driven step selection (Module M1, the "autonomous" part).

At each turn the agent asks the local LLM to choose the next action from a
fixed menu of scope-safe candidate steps, given what it has learned so far.
The model decides *which* step runs next, in *what* order, and *when to stop*
— that is the genuine agentic decision. It cannot invent tools or targets:
it may only pick an id from the menu, so the Scope & Safety Engine and the
tool-safety guarantees never depend on model output.

If no LLM is available, or the model returns an unusable answer, `choose()`
falls back to the planned order. That keeps runs reproducible and safe while
clearly distinguishing an AI-driven run from a scripted one.
"""
from __future__ import annotations

from backend.agent.llm import LLMClient
from backend.agent.plan import Step

DECIDE_SYSTEM = (
    "You are PHANTOM, an autonomous red-team agent working strictly inside an "
    "authorized, isolated practice lab. Decide the single best next action from "
    "the numbered menu, based on what has been learned so far. Think like a "
    "pentester: recon before scanning, confirm a weakness before exploiting it, "
    "and stop once the goal is met. You may ONLY choose an id from the menu — "
    "you cannot invent tools or targets. Respond with JSON only, no prose: "
    '{"step": "<id or DONE>", "reason": "<one short sentence>"}'
)


def choose(
    llm: LLMClient,
    goal: str,
    target: str,
    history: list[str],
    remaining: list[Step],
    *,
    use_llm: bool,
) -> tuple[Step | None, str]:
    """Pick the next step from `remaining`.

    Returns (step, reason). `step` is None to mean "stop here" (only the LLM
    path can choose that, and only after at least one step has run).
    """
    if not remaining:
        return None, "nothing left to do"

    # Scripted fallback: planned order, no model involved.
    if not use_llm:
        return remaining[0], "planned order"

    menu = "\n".join(
        f"- {s.id}: {s.title}  [tool {s.tool}, ATT&CK {s.technique}]"
        for s in remaining
    )
    done = "\n".join(history[-8:]) if history else "nothing yet"
    prompt = (
        f"Goal: {goal}\n"
        f"Authorized lab target: {target}\n\n"
        f"What has happened so far:\n{done}\n\n"
        f"Remaining allowed actions:\n{menu}\n\n"
        "Choose the id of the next action that best advances the goal. "
        + ("Choose DONE if the goal is already met.\n" if history else "")
        + "JSON only."
    )

    try:
        obj = llm.complete_json(prompt, system=DECIDE_SYSTEM)
    except Exception:  # noqa: BLE001 — a model hiccup must never break a run
        obj = {}

    choice = str(obj.get("step", "")).strip()
    reason = str(obj.get("reason", "")).strip()

    # The model may only stop after it has actually done something.
    if choice.upper() == "DONE" and history:
        return None, reason or "goal met"

    for s in remaining:
        if s.id == choice or choice.endswith(s.id):
            return s, reason or f"model chose {s.id}"

    # Empty / hallucinated id: fall back to the planned order, still safe.
    return remaining[0], "fell back to planned order"

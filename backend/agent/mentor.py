"""AI Mentor (Module M9) — explains a step, tool, or finding.

Strictly grounded: the mentor only explains things that exist in real run data,
the arsenal catalog, or the ATT&CK knowledge base. It never invents findings. It
is read-only (it cannot launch anything). If asked about something not present
in the grounding context, it says so rather than guessing.
"""
from __future__ import annotations

from backend.agent.llm import get_llm
from backend.kb import arsenal
from backend.kb.attack_data import TECHNIQUES
from backend.db import SessionLocal
from backend.models import Run
from sqlalchemy import select


def _run_context(run_id: str | None) -> dict | None:
    if not run_id:
        return None
    with SessionLocal() as db:
        r = db.scalar(select(Run).where(Run.run_id == run_id))
        if not r:
            return None
        return {
            "run_id": r.run_id, "target": r.target, "mode": r.mode,
            "status": r.status, "summary": (r.data or {}).get("summary", ""),
            "findings": (r.data or {}).get("findings", []),
            "chain": (r.data or {}).get("chain", []),
        }


def _ground(question: str, run_id: str | None) -> tuple[str, list[str]]:
    """Build a grounding block from real data relevant to the question."""
    facts: list[str] = []
    sources: list[str] = []
    q = question.lower()

    run = _run_context(run_id)
    if run:
        sources.append(f"run:{run['run_id']}")
        facts.append(
            f"Run {run['run_id']} ({run['mode']}) against {run['target']} — "
            f"status {run['status']}. {run['summary']}"
        )
        for f in run["findings"][:12]:
            if isinstance(f, dict) and f.get("title"):
                facts.append(
                    f"Finding: [{f.get('severity','?')}] {f['title']} "
                    f"({f.get('technique','')}). Evidence: {f.get('evidence','')}. "
                    f"Fix: {f.get('remediation','')}"
                )
        for c in run["chain"]:
            facts.append(f"Step: {c.get('label','')} ({c.get('technique','')})")

    # Arsenal tool hits.
    for t in arsenal.list_arsenal():
        if t["slug"] in q or t["name"].lower() in q:
            sources.append(f"arsenal:{t['slug']}")
            facts.append(f"Tool {t['name']}: {t['what']} When: {t['when']} "
                         f"ATT&CK: {', '.join(t['attack'])}. Example: {t['example']}")

    # ATT&CK technique hits.
    for tid, tech in TECHNIQUES.items():
        if tid.lower() in q or tech["name"].lower() in q:
            sources.append(f"attack:{tid}")
            facts.append(f"ATT&CK {tid} {tech['name']} ({tech['tactic']}): "
                         f"{tech['description']} Mitigation: {tech['mitigation']}")

    return "\n".join(f"- {x}" for x in facts), sorted(set(sources))


def explain(question: str, run_id: str | None = None) -> dict:
    grounding, sources = _ground(question, run_id)
    if not grounding:
        return {
            "answer": (
                "I can only explain things that appear in your real run data, the "
                "tool arsenal, or the ATT&CK knowledge base — and I couldn't find "
                "anything matching that. Try naming a tool (e.g. sqlmap), an ATT&CK "
                "ID (e.g. T1190), or run an agent operation first so I have findings "
                "to explain."
            ),
            "sources": [],
            "grounded": False,
        }

    llm = get_llm()
    system = (
        "You are PHANTOM's security mentor for a learner. Explain clearly and "
        "briefly. Use ONLY the facts provided; never invent findings, tools, or "
        "CVEs. If the facts don't cover the question, say what is missing. You are "
        "read-only and never instruct the user to attack anything out of scope."
    )
    prompt = (
        f"Question: {question}\n\nGrounded facts (the only source of truth):\n"
        f"{grounding}\n\nAnswer the question using only these facts, for a learner."
    )
    answer = llm.complete(prompt, system=system).strip()
    if not answer or answer.startswith("[llm error"):
        # Offline/sparse fallback: present the grounded facts directly.
        answer = (
            "Here is what the real data shows:\n" + grounding +
            "\n\n(These are drawn directly from your run data and knowledge base.)"
        )
    return {"answer": answer, "sources": sources, "grounded": True}

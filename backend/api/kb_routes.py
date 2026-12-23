"""Knowledge Base + Tool Arsenal API (Phase 3)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.kb import arsenal, cve
from backend.kb.attack_data import TACTICS, TECHNIQUES
from backend.safety import scope
from backend.tools import live

router = APIRouter(prefix="/api")


# ------------------------------------------------------------------- arsenal
@router.get("/arsenal")
def get_arsenal() -> dict:
    return {"tools": arsenal.list_arsenal()}


@router.get("/arsenal/{slug}")
def get_arsenal_tool(slug: str) -> dict:
    tool = arsenal.get_tool(slug)
    if not tool:
        raise HTTPException(404, "tool not found")
    return tool


class LaunchRequest(BaseModel):
    slug: str
    target: str
    execute: bool = False  # when true, actually run the tool (if runnable)


@router.post("/arsenal/launch")
def launch_tool(req: LaunchRequest) -> dict:
    """Scope-gated launch control.

    With execute=false it is a dry-run: it returns only the scope DECISION
    (AUTHORIZED/BLOCKED) so the UI can show the safety model before anything
    runs. With execute=true, a runnable tool (e.g. nmap) is *actually executed*
    — but only after the scope engine authorizes it, so execution never reaches
    a target outside the allowlist.
    """
    tool = arsenal.get_tool(req.slug)
    if not tool:
        raise HTTPException(404, "tool not found")
    action = "httpx_probe" if tool["passive"] else "vuln_scan"
    if tool["category"] == "exploitation":
        action = "exploit"
    decision = scope.authorize(action, req.target, actor="arsenal")

    runnable = req.slug in live.RUNNABLE
    result: dict | None = None
    executed = False
    if req.execute and decision.allowed and runnable:
        result = live.run_live(req.slug, req.target)
        executed = bool(result.get("ran"))

    if req.execute and not runnable:
        note = "This tool has no live runner yet; the scope check above still applies."
    elif executed:
        note = f"Executed against {req.target} after the scope check authorized it."
    elif req.execute and not decision.allowed:
        note = "Blocked by the scope engine — the tool was NOT run."
    else:
        note = (
            "Dry-run: scope checked, nothing executed."
            + (" This tool can be run for real against a lab target." if runnable else "")
        )

    return {
        "slug": req.slug,
        "target": req.target,
        "allowed": decision.allowed,
        "classification": decision.classification.value,
        "reason": decision.reason,
        "runnable": runnable,
        "executed": executed,
        "result": result,
        "note": note,
    }


# ------------------------------------------------------------------------ KB
@router.get("/kb/attack")
def kb_attack() -> dict:
    return {
        "tactics": [{"id": t[0], "name": t[1], "description": t[2]} for t in TACTICS],
        "techniques": [{"id": k, **v} for k, v in TECHNIQUES.items()],
    }


@router.get("/kb/cve")
def kb_cve(product: str, limit: int = 8) -> dict:
    if not product.strip():
        raise HTTPException(400, "product is required")
    return cve.search_cves(product, limit=limit)

"""Knowledge Base + Tool Arsenal API (Phase 3)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from backend.kb import arsenal, cve
from backend.kb.attack_data import TACTICS, TECHNIQUES
from backend.safety import scope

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


@router.post("/arsenal/launch")
def launch_tool(req: LaunchRequest) -> dict:
    """Scope-gated launch control. In Phase 3 this returns the scope DECISION
    (a dry-run) so the UI can show AUTHORIZED/BLOCKED before any tool is wired
    to actually execute. Real execution is enabled in Phases 4-5 behind the
    same gate."""
    tool = arsenal.get_tool(req.slug)
    if not tool:
        raise HTTPException(404, "tool not found")
    action = "httpx_probe" if tool["passive"] else "vuln_scan"
    if tool["category"] == "exploitation":
        action = "exploit"
    decision = scope.authorize(action, req.target, actor="arsenal")
    return {
        "slug": req.slug,
        "target": req.target,
        "allowed": decision.allowed,
        "classification": decision.classification.value,
        "reason": decision.reason,
        "executed": False,
        "note": (
            "Dry-run: scope checked. Live execution of this tool lands in "
            f"{tool['available_phase']}."
        ),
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

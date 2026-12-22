"""REST routes for PHANTOM (Phase 0 surface).

Later phases add recon, agent-run, arsenal, KB, benchmark, report and mentor
routers. Phase 0 exposes health, the scope engine, targets and the audit log.
"""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.api import schemas
from backend.config import get_settings
from backend.db import get_session
from backend.models import AuditEvent, Target
from backend.safety import audit, scope

router = APIRouter(prefix="/api")


@router.get("/health", response_model=schemas.HealthResponse)
def health() -> schemas.HealthResponse:
    s = get_settings()
    return schemas.HealthResponse(
        app=s.APP_NAME,
        version=s.APP_VERSION,
        status="ok",
        scope_lock=s.SCOPE_LOCK_ENABLED,
        allowlist=s.ALLOWLIST,
    )


@router.post("/scope/authorize", response_model=schemas.DecisionResponse)
def scope_authorize(req: schemas.AuthorizeRequest) -> schemas.DecisionResponse:
    """Classify + gate an action. The decision is logged to the audit trail.

    This endpoint lets the UI demonstrate the scope lock live: ask to run an
    active action against a non-allowlisted host and watch it get refused.
    """
    decision = scope.authorize(req.action, req.target, actor=req.actor)
    return schemas.DecisionResponse(
        allowed=decision.allowed,
        classification=decision.classification.value,
        reason=decision.reason,
        normalized_target=decision.normalized_target,
    )


@router.get("/audit")
def get_audit(limit: int = 200) -> dict:
    """Return the most recent audit events (from the append-only log)."""
    events = audit.read_all()
    return {"count": len(events), "events": events[-limit:][::-1]}


@router.get("/targets", response_model=list[schemas.TargetOut])
def list_targets(db: Session = Depends(get_session)) -> list[Target]:
    return list(db.scalars(select(Target).order_by(Target.id)))


@router.post("/targets", response_model=schemas.TargetOut)
def create_target(
    body: schemas.TargetIn, db: Session = Depends(get_session)
) -> Target:
    host = body.host.strip().lower()
    if not host:
        raise HTTPException(status_code=400, detail="host is required")
    existing = db.scalar(select(Target).where(Target.host == host))
    if existing:
        raise HTTPException(status_code=409, detail="target already exists")
    authorized = scope.is_allowlisted(host)
    target = Target(
        host=host, label=body.label, kind=body.kind, authorized=authorized
    )
    db.add(target)
    db.commit()
    db.refresh(target)
    audit.record(
        action="register_target",
        target=host,
        decision="allowed",
        classification="meta",
        reason=f"target registered (authorized={authorized})",
        actor="user",
    )
    return target

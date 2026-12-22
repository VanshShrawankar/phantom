"""PDF report + AI mentor API (Phase 8)."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel
from sqlalchemy import select

from backend.agent import mentor
from backend.db import SessionLocal
from backend.models import Run
from backend.recon import osint
from backend.reports import pdf

router = APIRouter(prefix="/api")


@router.get("/runs/{run_id}/report")
def run_report(run_id: str) -> Response:
    with SessionLocal() as db:
        r = db.scalar(select(Run).where(Run.run_id == run_id))
        if not r:
            raise HTTPException(404, "run not found")
        run = {
            "run_id": r.run_id, "target": r.target, "mode": r.mode,
            "status": r.status, "model": r.model, "data": r.data or {},
        }
    data = pdf.build_run_report(run)
    return Response(
        content=data, media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="phantom-run-{run_id}.pdf"'},
    )


class OsintReportRequest(BaseModel):
    target: str


@router.post("/recon/report")
def recon_report(req: OsintReportRequest) -> Response:
    result = osint.run_osint(req.target)
    if result.get("error"):
        raise HTTPException(400, result["error"])
    data = pdf.build_osint_report(result)
    domain = result.get("domain", "target")
    return Response(
        content=data, media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="phantom-osint-{domain}.pdf"'},
    )


class MentorRequest(BaseModel):
    question: str
    run_id: str | None = None


@router.post("/mentor")
def mentor_explain(req: MentorRequest) -> dict:
    if not req.question.strip():
        raise HTTPException(400, "question is required")
    return mentor.explain(req.question, req.run_id)

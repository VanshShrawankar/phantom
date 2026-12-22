"""Recon (passive OSINT) API — Phase 1."""
from __future__ import annotations

from fastapi import APIRouter
from pydantic import BaseModel

from backend.recon import osint

router = APIRouter(prefix="/api/recon")


class ReconRequest(BaseModel):
    target: str


@router.post("")
def run_recon(req: ReconRequest) -> dict:
    """Run passive OSINT against any domain. Advisory only; fully scope-logged."""
    return osint.run_osint(req.target)

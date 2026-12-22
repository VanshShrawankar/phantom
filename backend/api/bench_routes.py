"""Benchmark API (Phase 7)."""
from __future__ import annotations

from fastapi import APIRouter

from backend.bench import runner
from backend.bench.suite import SUITE

router = APIRouter(prefix="/api/bench")


@router.get("/suite")
def get_suite() -> dict:
    return {
        "challenges": [
            {"id": c.id, "name": c.name, "mode": c.mode, "target": c.target,
             "description": c.description}
            for c in SUITE
        ]
    }


@router.post("/run")
def run() -> dict:
    """Run the full suite against the lab and return a scorecard."""
    return runner.run_suite()


@router.get("/results")
def results() -> dict:
    return {"latest": runner.latest(), "history": runner.load_history()[-10:]}

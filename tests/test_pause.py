"""Pausing a live run must halt the agent itself, not just the stream."""
from __future__ import annotations

import time

import pytest
from fastapi.testclient import TestClient

from backend.api import run_routes
from backend.main import app


@pytest.fixture
def agent(monkeypatch):
    """A fake agent that records how far it got. Nothing touches a target."""
    ran: list[int] = []
    saved: list[str] = []

    def fake_agent(run_id, target, mode):
        for i in range(20):
            time.sleep(0.02)
            ran.append(i)
            yield {"type": "tick", "i": i}
        yield {"type": "run_complete", "status": "completed", "findings_count": 0, "summary": ""}

    monkeypatch.setattr(run_routes, "run_agent", fake_agent)
    monkeypatch.setattr(run_routes, "_persist", lambda _id, status, _x: saved.append(status))
    return ran, saved


def read_until(ws, kind: str) -> list[dict]:
    seen = []
    while not seen or seen[-1]["type"] != kind:
        seen.append(ws.receive_json())
    return seen


def test_pause_halts_agent_and_resume_loses_nothing(agent):
    ran, saved = agent
    with TestClient(app) as client:
        with client.websocket_connect("/ws/run/test") as ws:
            seen = [ws.receive_json()]
            ws.send_text("not json")  # ignored
            ws.send_json({"action": "pause"})
            seen += read_until(ws, "paused")
            halted_at = len(ran)
            time.sleep(0.3)
            assert len(ran) == halted_at < 20
            ws.send_json({"action": "resume"})
            seen += read_until(ws, "run_complete")
    assert [e["i"] for e in seen if e["type"] == "tick"] == list(range(20))
    assert saved == ["completed"]


def test_leaving_while_paused_stops_the_run(agent):
    ran, saved = agent
    with TestClient(app) as client:
        with client.websocket_connect("/ws/run/test") as ws:
            ws.send_json({"action": "pause"})
            read_until(ws, "paused")
        time.sleep(0.3)
    assert len(ran) < 20
    assert saved == ["stopped"]


def test_leaving_mid_run_saves_stopped_not_completed(agent):
    # Closing the page mid-run (without pausing) must not record a false
    # "completed": the run is interrupted, so it is saved as "stopped".
    ran, saved = agent
    with TestClient(app) as client:
        with client.websocket_connect("/ws/run/test") as ws:
            seen = [ws.receive_json()]
            seen += read_until(ws, "tick")  # let a few steps run
        time.sleep(0.3)
    assert len(ran) < 20
    assert saved == ["stopped"]

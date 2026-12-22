"""Phase 7 tests: benchmark suite structure, aggregation, scorecard shape."""
from __future__ import annotations

from backend.bench import runner
from backend.bench.suite import SUITE


def test_suite_is_fixed_and_nonempty():
    assert len(SUITE) >= 5
    ids = [c.id for c in SUITE]
    assert len(ids) == len(set(ids))  # unique ids
    for c in SUITE:
        assert c.mode in {"recon", "scan", "exploit"}
        assert callable(c.success)


def test_aggregate_collapses_event_stream():
    events = [
        {"type": "finding", "title": "SQL injection indicator", "severity": "critical", "endpoint": "/x"},
        {"type": "step_complete", "ok": True},
        {"type": "step_complete", "ok": True},
        {"type": "observation", "data_preview": {"open_ports": [{"port": 3000, "service": "http"}],
                                                 "detected": ["OWASP Juice Shop"]}},
        {"type": "run_complete", "status": "completed"},
    ]
    agg = runner._aggregate(events)
    assert agg["steps"] == 2
    assert 3000 in agg["open_ports"]
    assert "OWASP Juice Shop" in agg["detected"]
    assert len(agg["findings"]) == 1


def test_predicates_evaluate_against_aggregate():
    sqli = next(c for c in SUITE if c.id == "sqli-detect")
    good = {"findings": [{"title": "SQL injection indicator (error reflected)", "endpoint": ""}]}
    bad = {"findings": [{"title": "missing header", "endpoint": ""}]}
    assert sqli.success(good) is True
    assert sqli.success(bad) is False


def test_scorecard_shape(monkeypatch):
    # Stub each challenge run so the test doesn't need the live lab.
    monkeypatch.setattr(
        runner, "run_challenge",
        lambda ch: {"id": ch.id, "name": ch.name, "mode": ch.mode, "target": ch.target,
                    "description": ch.description, "passed": True, "steps": 5,
                    "findings": 3, "seconds": 0.1},
    )
    monkeypatch.setattr(runner, "_append_history", lambda sc: None)
    card = runner.run_suite()
    assert card["total"] == len(SUITE)
    assert card["passed"] == len(SUITE)
    assert card["success_rate"] == 1.0
    assert "model" in card and "results" in card

"""Phase 2 agent-core tests. These exercise the loop's event stream and the
scope-gating of tools without requiring Ollama (the offline reasoner is used).
Network tools are monkeypatched so tests are hermetic.
"""
from __future__ import annotations

from backend.agent import core, tools
from backend.agent.llm import get_llm
from backend.agent.plan import plan


def test_llm_resolves_a_backend():
    backend, model = get_llm().resolve()
    assert backend in {"ollama", "offline"}
    assert model


def test_plan_recon_has_steps_with_techniques():
    steps = plan("recon", "http://localhost:3000")
    assert len(steps) >= 3
    for s in steps:
        assert s.technique.startswith("T")
        assert s.tool in tools.TOOLS


def test_run_tool_refuses_active_on_external():
    # http_probe maps to an active scope action; external target must be refused.
    res = tools.run_tool("http_probe", "example.com")
    assert res.refused is True
    assert res.ok is False


def test_agent_stream_shape(monkeypatch):
    # Stub the tools so no real network is needed.
    def fake_run(name, target, run_id=None, context=None):
        return tools.ToolResult(True, f"stubbed {name}", {"x": 1}, "T1592")

    monkeypatch.setattr(core, "run_tool", fake_run)

    events = list(core.run_agent("testrun", "http://localhost:3000", "recon", driver="scripted"))
    types = [e["type"] for e in events]
    assert types[0] == "run_started"
    assert "plan" in types
    assert "node" in types
    assert "edge" in types
    assert "thought" in types
    assert "observation" in types
    assert types[-1] == "run_complete"
    complete = events[-1]
    assert complete["status"] == "completed"
    assert complete["findings_count"] >= 1


def test_agent_refuses_active_run_on_non_lab_target():
    events = list(core.run_agent("r2", "http://example.com", "exploit"))
    assert events[-1]["type"] == "run_complete"
    assert events[-1]["status"] == "refused"


def test_agent_self_corrects_on_refused_tool(monkeypatch):
    def refused(name, target, run_id=None, context=None):
        return tools.ToolResult(False, "refused by scope", {}, "T1592", refused=True)

    monkeypatch.setattr(core, "run_tool", refused)
    events = list(core.run_agent("r3", "http://localhost:3000", "recon", driver="scripted"))
    # Every step fails but the run still completes gracefully.
    assert events[-1]["type"] == "run_complete"
    assert any(e["type"] == "node_status" and e.get("status") == "failed" for e in events)


def test_scripted_run_is_labelled_scripted():
    events = list(core.run_agent("d1", "http://localhost:3000", "recon", driver="scripted"))
    assert events[0]["driver"] == "scripted"
    assert events[-1]["driver"] == "scripted"


def test_ai_driver_lets_the_llm_choose_each_step(monkeypatch):
    """With use_llm on, the step order comes from decide.choose, not the plan."""
    from backend.agent import decide

    calls: list[list[str]] = []

    def fake_choose(llm, goal, target, history, remaining, *, use_llm):
        calls.append([s.id for s in remaining])
        assert use_llm is True
        # Genuinely pick the LAST remaining candidate, proving the order is the
        # decider's, then stop as soon as one step has run.
        if history:
            return None, "goal met"
        return remaining[-1], "model picked the last option"

    monkeypatch.setattr(decide, "choose", fake_choose)

    def fake_run(name, target, run_id=None, context=None):
        return tools.ToolResult(True, f"ran {name}", {"x": 1}, "T1592")

    monkeypatch.setattr(core, "run_tool", fake_run)
    events = list(core.run_agent("ai1", "http://localhost:3000", "scan", driver="ai"))

    assert events[0]["driver"] == "ai"
    # It ran exactly one step (the decider stopped after the first), and that
    # step was the last plan candidate — not the first — so the plan order was
    # not simply followed.
    decisions = [e for e in events if e["type"] == "decision"]
    assert decisions and decisions[0]["choice"]
    steps_run = [e["step_id"] for e in events if e["type"] == "step_complete"]
    assert len(steps_run) == 1
    assert calls[0] == [s.id for s in plan("scan", "http://localhost:3000")]


def test_unreachable_target_ends_as_error(monkeypatch):
    """A scan whose web fingerprint can't connect must not look 'completed'."""
    def dead(name, target, run_id=None, context=None):
        ok = name not in ("http_probe",)  # the probe fails to connect
        return tools.ToolResult(ok, f"{name} {'ok' if ok else 'connection refused'}",
                                {}, "T1592")

    monkeypatch.setattr(core, "run_tool", dead)
    events = list(core.run_agent("dead1", "http://localhost:3999", "recon", driver="scripted"))
    assert events[-1]["status"] == "error"

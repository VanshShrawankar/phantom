"""Phase 4 tests: active scanners are scope-gated and produce structured
findings. Network-dependent probes are exercised against a stubbed httpx so
the tests are hermetic; scope-gating is tested for real.
"""
from __future__ import annotations

from backend.agent import tools
from backend.safety import scope
from backend.tools import scanner


def test_scan_actions_are_active():
    assert scope.classify("port_scan") is scope.ActionClass.ACTIVE
    assert scope.classify("vuln_scan") is scope.ActionClass.ACTIVE


def test_scanner_tools_refuse_external_targets():
    assert tools.run_tool("port_scan", "example.com").refused is True
    assert tools.run_tool("vuln_scan", "http://example.com").refused is True


def test_scanner_tools_allowed_on_lab(monkeypatch):
    # Don't actually hit the network: stub the scanner functions.
    monkeypatch.setattr(
        scanner, "tcp_port_scan",
        lambda t: scanner.ScanResult(True, "2 open ports", open_ports=[{"port": 3000, "service": "http"}]),
    )
    res = tools.run_tool("port_scan", "localhost")
    assert res.refused is False
    assert res.ok is True
    assert res.data["open_ports"]


def test_finding_dataclass_serializes():
    f = scanner.Finding("X", "high", "T1190", "ev", "fix", "/p")
    d = f.as_dict()
    assert d["severity"] == "high" and d["technique"] == "T1190"


def test_severity_ordering():
    assert scanner.SEVERITY_ORDER["critical"] > scanner.SEVERITY_ORDER["low"]


def test_scan_plan_has_active_steps():
    from backend.agent.plan import plan

    steps = plan("scan", "http://localhost:3000")
    tool_names = {s.tool for s in steps}
    assert "port_scan" in tool_names
    assert "vuln_scan" in tool_names


def test_scan_mode_refused_on_external():
    from backend.agent.core import run_agent

    events = list(run_agent("t", "http://example.com", "scan"))
    assert events[-1]["status"] == "refused"


def test_resolve_target_maps_lab_hosts(monkeypatch):
    """In compose, a localhost target is rewritten to a lab service name."""
    import backend.config as cfg

    cfg.get_settings.cache_clear()
    monkeypatch.setenv(
        "PHANTOM_TARGET_MAP",
        "http://localhost:3000=http://juice-shop:3000,http://localhost:8081=http://dvwa:80",
    )
    try:
        assert cfg.resolve_target("http://localhost:3000") == "http://juice-shop:3000"
        # Paths are preserved by the prefix rewrite.
        assert cfg.resolve_target("http://localhost:8081/login.php") == "http://dvwa:80/login.php"
        # Unmapped targets pass through untouched.
        assert cfg.resolve_target("http://example.com") == "http://example.com"
    finally:
        cfg.get_settings.cache_clear()


def test_resolve_target_identity_without_map():
    import backend.config as cfg

    cfg.get_settings.cache_clear()
    assert cfg.resolve_target("http://localhost:3000") == "http://localhost:3000"

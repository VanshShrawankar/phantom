"""Tests for Phase 1 passive recon: normalization, validation, surface map,
and that collectors are gated as PASSIVE actions. Network calls are not made
here; the orchestrator logic is tested with monkeypatched collectors.
"""
from __future__ import annotations

from backend.recon import collectors, osint
from backend.recon.surface import build_surface
from backend.safety import scope


def test_normalize_domain_strips_scheme_and_path():
    assert osint.normalize_domain("https://Example.com/path?q=1") == "example.com"
    assert osint.normalize_domain("http://sub.example.com:443") == "sub.example.com"


def test_domain_validation():
    assert osint.is_valid_domain("example.com")
    assert osint.is_valid_domain("a.b.example.co.uk")
    assert not osint.is_valid_domain("not a domain")
    assert not osint.is_valid_domain("http://x")


def test_invalid_domain_returns_error(monkeypatch):
    out = osint.run_osint("this is not valid")
    assert "error" in out


def test_recon_steps_are_passive_and_logged():
    # All recon action verbs must classify as PASSIVE.
    for verb in (
        "dns_lookup",
        "whois",
        "cert_transparency",
        "ssl_inspect",
        "tech_fingerprint_passive",
        "asn_lookup",
        "archive_history",
        "public_email_harvest",
        "breach_indicator_lookup",
    ):
        assert scope.classify(verb) is scope.ActionClass.PASSIVE


def test_breach_indicators_flags_missing_email_auth():
    dns_data = {"email_auth": {"spf": False, "dmarc": False}}
    out = collectors.breach_indicators(dns_data, {}, {})
    assert out["advisory"] is True
    joined = " ".join(out["indicators"]).lower()
    assert "spf" in joined and "dmarc" in joined


def test_surface_map_builds_nodes_and_edges():
    data = {
        "dns": {"records": {"A": ["1.2.3.4"], "NS": ["ns1.example.com"], "MX": []}},
        "subdomains": {"count": 2, "subdomains": ["api.example.com", "www.example.com"]},
        "asn": {"asn": "64500", "asn_name": "EXAMPLE"},
        "tech": {"technologies": [{"value": "nginx"}], "missing_security_headers": ["csp"]},
        "breach": {"indicators": ["x"]},
    }
    surface = build_surface("example.com", data)
    ids = {n["id"] for n in surface["nodes"]}
    assert "domain:example.com" in ids
    assert "host:1.2.3.4" in ids
    assert "sub:api.example.com" in ids
    assert surface["summary"]["subdomains"] == 2
    assert surface["summary"]["exposure"] in {"low", "medium", "high"}
    assert surface["edges"]  # has at least one edge


def test_orchestrator_gates_each_step(monkeypatch):
    # Force scope to refuse everything; steps should be skipped, not executed.
    monkeypatch.setattr(
        scope,
        "authorize",
        lambda *a, **k: scope.Decision(False, scope.ActionClass.PASSIVE, "test-refuse", a[1] if len(a) > 1 else None),
    )
    out = osint.run_osint("example.com")
    assert out["dns"]["skipped"] is True

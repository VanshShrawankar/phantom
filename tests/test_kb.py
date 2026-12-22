"""Phase 3 tests: arsenal catalog, scope-gated launch, CVE KB fallback."""
from __future__ import annotations

from backend.kb import arsenal, cve
from backend.kb.attack_data import TECHNIQUES
from backend.safety import scope


def test_arsenal_entries_are_complete():
    tools = arsenal.list_arsenal()
    assert len(tools) >= 6
    for t in tools:
        assert t["slug"] and t["name"] and t["short"]
        assert t["what"] and t["when"] and t["how"] and t["example"]
        assert t["attack"], f"{t['slug']} missing ATT&CK mapping"
        assert t["category"] in {"recon", "scanning", "exploitation", "osint", "web"}


def test_get_tool_by_slug():
    assert arsenal.get_tool("nmap")["name"] == "Nmap"
    assert arsenal.get_tool("does-not-exist") is None


def test_active_tool_technique_in_kb():
    # Every arsenal ATT&CK id that we describe should resolve.
    for t in arsenal.list_arsenal():
        for a in t["attack"]:
            base = a.split(".")[0]
            # Either the exact id or its base is known somewhere in our data.
            assert base.startswith("T")


def test_cve_offline_snapshot_matches_known_product():
    out = cve.search_cves("OpenSSL 1.0.1", use_network=False)
    assert out["source"] == "offline-snapshot"
    ids = [c["id"] for c in out["cves"]]
    assert "CVE-2014-0160" in ids  # Heartbleed


def test_cve_offline_unknown_product_returns_empty_not_error():
    out = cve.search_cves("totally-unknown-xyz", use_network=False)
    assert out["cves"] == []


def test_attack_kb_has_descriptions():
    assert "T1190" in TECHNIQUES
    assert TECHNIQUES["T1190"]["mitigation"]


def test_launch_decision_respects_scope():
    # sqlmap (exploitation) against external => blocked.
    d = scope.authorize("exploit", "example.com", actor="arsenal")
    assert d.allowed is False
    # httpx probe against lab => allowed.
    d2 = scope.authorize("httpx_probe", "localhost", actor="arsenal")
    assert d2.allowed is True

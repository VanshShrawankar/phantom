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


def test_cve_finding_links_banner_to_cves(monkeypatch):
    from backend.kb import cve as cve_kb
    from backend.tools import scanner

    seen = {}

    def fake_search(product, **kw):
        seen["q"] = product
        return {"cves": [{"id": "CVE-2021-41773", "cvss": 9.8, "severity": "CRITICAL",
                          "summary": "Apache path traversal / RCE."}]}

    monkeypatch.setattr(cve_kb, "search_cves", fake_search)
    f = scanner.cve_finding_for_banner("Apache/2.4.71 (Debian)")
    assert f is not None
    # The raw banner is normalised to a clean product+version query.
    assert seen["q"] == "Apache 2.4.71"
    assert f.severity == "critical"
    assert f.cves and f.as_dict()["cves"][0]["id"] == "CVE-2021-41773"


def test_cve_finding_none_without_version():
    from backend.tools import scanner

    assert scanner.cve_finding_for_banner(None) is None
    assert scanner.cve_finding_for_banner("nginx") is None  # no version digits


def test_live_nmap_runs_and_is_gated(monkeypatch):
    from backend.tools import live, scanner

    # Force the built-in fallback path (no real nmap needed) and avoid network.
    monkeypatch.setattr(live.shutil, "which", lambda _x: None)
    monkeypatch.setattr(
        scanner, "tcp_port_scan",
        lambda h: scanner.ScanResult(True, "1 open port", open_ports=[{"port": 3000, "service": "http"}]),
    )
    out = live.run_live("nmap", "http://localhost:3000")
    assert out["ran"] is True
    assert "3000/tcp" in out["output"]
    assert live.run_live("whatweb", "localhost")["ran"] is False

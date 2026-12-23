"""Phase 8 tests: PDF generation and the grounded, non-fabricating mentor."""
from __future__ import annotations

from backend.agent import mentor
from backend.reports import pdf


def _sample_run() -> dict:
    return {
        "run_id": "t1", "target": "http://localhost:3000", "mode": "exploit",
        "status": "completed", "model": "offline",
        "data": {
            "summary": "Exploit chain completed.",
            "findings": [
                {"title": "SQL injection authentication bypass", "severity": "critical",
                 "technique": "T1190", "evidence": "bypassed", "remediation": "parameterize",
                 "endpoint": "/rest/user/login"},
            ],
            "chain": [{"label": "Target", "kind": "target", "technique": ""}],
        },
    }


def test_run_report_is_a_pdf():
    data = pdf.build_run_report(_sample_run())
    assert data[:5] == b"%PDF-"
    assert len(data) > 1000


def test_osint_report_is_a_pdf():
    data = pdf.build_osint_report({
        "domain": "example.com",
        "surface": {"summary": {"exposure": "low", "subdomains": 1, "hosts": 1, "technologies": 1}},
        "breach": {"indicators": []},
        "asn": {"ip": "1.2.3.4", "asn": "64500", "asn_name": "X"},
        "dns": {"records": {"A": ["1.2.3.4"]}, "email_auth": {"spf": True, "dmarc": True}},
        "subdomains": {"subdomains": []},
    })
    assert data[:5] == b"%PDF-"


def test_mentor_grounds_on_attack_id():
    out = mentor.explain("What is T1190?")
    assert out["grounded"] is True
    assert "attack:T1190" in out["sources"]


def test_mentor_explains_with_real_facts_offline():
    # With no LLM, the mentor must return the real KB fact, not generic filler.
    out = mentor.explain("What is T1190?")
    assert "Exploit Public-Facing Application" in out["answer"]
    assert "Mitigation" in out["answer"]
    assert out.get("llm") is False


def test_mentor_grounds_on_tool():
    out = mentor.explain("Explain the sqlmap tool")
    assert out["grounded"] is True
    assert any(s.startswith("arsenal:sqlmap") for s in out["sources"])


def test_mentor_refuses_to_fabricate():
    out = mentor.explain("Tell me about the secret backdoor you found in their mainframe")
    assert out["grounded"] is False
    assert out["sources"] == []

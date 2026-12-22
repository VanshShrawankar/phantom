"""Agent-facing tools. Each tool is scope-gated before it runs and tagged with
a MITRE ATT&CK technique. Phase 2 ships recon tools (safe against the lab);
active scanning/exploitation tools arrive in Phases 4-5.

A tool returns a dict:
  {"ok": bool, "summary": str, "data": {...}, "technique": "T####"}
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Callable

import httpx

from backend.recon import collectors
from backend.safety import scope
from backend.tools import scanner


@dataclass
class ToolResult:
    ok: bool
    summary: str
    data: dict[str, Any]
    technique: str
    refused: bool = False
    findings: list[dict] = None  # type: ignore[assignment]

    def __post_init__(self) -> None:
        if self.findings is None:
            self.findings = []


@dataclass
class Tool:
    name: str
    action: str  # scope action verb
    technique: str
    description: str
    run: Callable[[str], ToolResult]


def _http_probe(target: str) -> ToolResult:
    """Fetch the lab target's homepage + a couple of well-known endpoints to
    fingerprint it. Allowed because lab targets are on the allowlist."""
    base = target if target.startswith("http") else f"http://{target}"
    findings: dict[str, Any] = {"base": base, "endpoints": {}}
    try:
        with httpx.Client(timeout=8.0, follow_redirects=True) as c:
            root = c.get(base)
            findings["status"] = root.status_code
            findings["server"] = root.headers.get("server")
            findings["title"] = _title(root.text)
            for ep in ("/robots.txt", "/rest/admin/application-version", "/#/", "/login.php"):
                try:
                    r = c.get(base.rstrip("/") + ep)
                    findings["endpoints"][ep] = r.status_code
                except httpx.HTTPError:
                    findings["endpoints"][ep] = None
        tech = []
        body = (root.text or "").lower()
        if "juice" in body or findings["title"] and "juice" in findings["title"].lower():
            tech.append("OWASP Juice Shop")
        if "dvwa" in body:
            tech.append("DVWA")
        findings["detected"] = tech
        return ToolResult(
            True,
            f"HTTP {findings['status']} from {base}"
            + (f" — detected {', '.join(tech)}" if tech else ""),
            findings,
            "T1592",
        )
    except httpx.HTTPError as e:
        return ToolResult(False, f"probe failed: {e}", findings, "T1592")


def _title(html: str) -> str | None:
    import re

    m = re.search(r"<title>(.*?)</title>", html, re.I | re.S)
    return m.group(1).strip() if m else None


def _dns_tool(target: str) -> ToolResult:
    host = scope._normalize_host(target) or target
    data = collectors.collect_dns(host) if "." in host and not host.replace(".", "").isdigit() else {"records": {}, "email_auth": {}}
    a = data.get("records", {}).get("A", [])
    return ToolResult(True, f"resolved {len(a)} A record(s)", data, "T1590.002")


def _endpoint_enum(target: str) -> ToolResult:
    """Light, passive-style path discovery against the lab (known paths only,
    no brute force — that's gobuster in Phase 4)."""
    base = target if target.startswith("http") else f"http://{target}"
    paths = [
        "/", "/#/login", "/#/search", "/api/", "/rest/products/search",
        "/ftp", "/robots.txt", "/sitemap.xml", "/vulnerabilities/", "/setup.php",
    ]
    found: dict[str, int] = {}
    try:
        with httpx.Client(timeout=6.0, follow_redirects=True) as c:
            for p in paths:
                try:
                    found[p] = c.get(base.rstrip("/") + p).status_code
                except httpx.HTTPError:
                    found[p] = 0
        live = [p for p, s in found.items() if s and s < 400]
        return ToolResult(True, f"{len(live)} reachable path(s)", {"paths": found}, "T1592")
    except httpx.HTTPError as e:
        return ToolResult(False, f"enumeration failed: {e}", {"paths": found}, "T1592")


def _port_scan(target: str) -> ToolResult:
    res = scanner.tcp_port_scan(target)
    return ToolResult(
        res.ok, res.summary,
        {"open_ports": res.open_ports, **res.data},
        "T1046",
        findings=[f.as_dict() for f in res.findings],
    )


def _vuln_scan(target: str) -> ToolResult:
    res = scanner.http_vuln_scan(target)
    # Enrich with CVE hints for any detected server banner.
    return ToolResult(
        res.ok, res.summary, {**res.data, "finding_count": len(res.findings)},
        "T1595.002",
        findings=[f.as_dict() for f in res.findings],
    )


TOOLS: dict[str, Tool] = {
    "port_scan": Tool(
        "port_scan", "port_scan", "T1046",
        "Active TCP connect() scan of common ports on a lab host.",
        _port_scan,
    ),
    "vuln_scan": Tool(
        "vuln_scan", "vuln_scan", "T1595.002",
        "Active HTTP weakness identification against a lab web target.",
        _vuln_scan,
    ),
    "http_probe": Tool(
        "http_probe", "httpx_probe", "T1592",
        "Fingerprint a web target via its homepage and known endpoints.",
        _http_probe,
    ),
    "dns_enum": Tool(
        "dns_enum", "dns_lookup", "T1590.002",
        "Resolve DNS records for the target.",
        _dns_tool,
    ),
    "endpoint_enum": Tool(
        "endpoint_enum", "httpx_probe", "T1592",
        "Check a small set of known web paths for reachability.",
        _endpoint_enum,
    ),
}


def run_tool(name: str, target: str, *, run_id: str | None = None) -> ToolResult:
    """Scope-gate then execute a tool. Refusal returns a ToolResult, not an
    exception, so the agent can observe and adapt."""
    tool = TOOLS.get(name)
    if not tool:
        return ToolResult(False, f"unknown tool '{name}'", {}, "T0000")
    decision = scope.authorize(tool.action, target, actor="agent", run_id=run_id)
    if not decision.allowed:
        return ToolResult(False, decision.reason, {}, tool.technique, refused=True)
    return tool.run(target)

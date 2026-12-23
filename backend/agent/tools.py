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

from backend.config import resolve_target
from backend.recon import collectors
from backend.safety import scope
from backend.tools import exploit as exploit_mod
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
    # Exploit/chaining tools read & write shared run state (e.g. a captured
    # token). When set, this is called with (target, context) instead of run().
    run_ctx: Callable[[str, dict], ToolResult] | None = None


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
    findings = list(res.findings)
    # M5: link the detected server banner to known CVEs from the KB.
    cve_finding = scanner.cve_finding_for_banner(res.data.get("server"))
    if cve_finding:
        findings.append(cve_finding)
    findings.sort(key=lambda f: scanner.SEVERITY_ORDER.get(f.severity, 0), reverse=True)
    return ToolResult(
        res.ok, res.summary, {**res.data, "finding_count": len(findings)},
        "T1595.002",
        findings=[f.as_dict() for f in findings],
    )


def _sqli_exploit(target: str, ctx: dict) -> ToolResult:
    res = exploit_mod.sqli_login_bypass(target)
    if res.ok and res.token:
        ctx["token"] = res.token  # hand off to the post-exploitation step
        ctx["identity"] = res.identity
    return ToolResult(
        res.ok, res.summary,
        {"attempts": res.attempts, "identity": res.identity,
         "token_captured": bool(res.token)},
        res.technique, findings=res.findings,
    )


def _post_exploit(target: str, ctx: dict) -> ToolResult:
    token = ctx.get("token")
    if not token:
        return ToolResult(
            False,
            "No session token from a prior step — nothing to escalate with.",
            {}, "T1078",
        )
    res = exploit_mod.post_exploit(target, token)
    return ToolResult(
        res.ok, res.summary, {"reached": res.post, "identity": res.identity},
        res.technique, findings=res.findings,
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
    "sqli_login_bypass": Tool(
        "sqli_login_bypass", "exploit", "T1190",
        "Exploit a SQL-injection login bypass on the lab web app.",
        lambda t: ToolResult(False, "exploit requires run context", {}, "T1190"),
        run_ctx=lambda t, ctx: _sqli_exploit(t, ctx),
    ),
    "post_exploit": Tool(
        "post_exploit", "post_exploit", "T1078",
        "Use a captured session token to reach authenticated endpoints.",
        lambda t: ToolResult(False, "post-exploit requires run context", {}, "T1078"),
        run_ctx=lambda t, ctx: _post_exploit(t, ctx),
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


def run_tool(
    name: str,
    target: str,
    *,
    run_id: str | None = None,
    context: dict | None = None,
) -> ToolResult:
    """Scope-gate then execute a tool. Refusal returns a ToolResult, not an
    exception, so the agent can observe and adapt."""
    tool = TOOLS.get(name)
    if not tool:
        return ToolResult(False, f"unknown tool '{name}'", {}, "T0000")
    decision = scope.authorize(tool.action, target, actor="agent", run_id=run_id)
    if not decision.allowed:
        return ToolResult(False, decision.reason, {}, tool.technique, refused=True)
    # Authorize on the UI-facing target, but connect to the reachable address
    # (identity locally; a lab service name under docker-compose).
    reachable = resolve_target(target)
    if tool.run_ctx is not None:
        return tool.run_ctx(reachable, context if context is not None else {})
    return tool.run(reachable)

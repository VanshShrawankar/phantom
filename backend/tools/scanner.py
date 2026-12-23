"""Active scanners (Phase 4). LAB ONLY — every entry point is scope-gated by
the caller (backend/agent/tools.py) before it runs.

These are real, active probes: a TCP connect() port scan and HTTP requests that
look for specific weaknesses. They are intentionally lightweight and polite
(short timeouts, small port list) because the only authorized targets are the
local lab. If the real CLI tools (nmap, nuclei) are installed they could be
driven here instead; absent those, these pure-Python scanners do the job.
"""
from __future__ import annotations

import socket
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass, field
from urllib.parse import urlparse

import httpx

COMMON_PORTS = [21, 22, 23, 25, 53, 80, 110, 143, 443, 445, 3000, 3306,
                5432, 6379, 8080, 8081, 8443, 9200, 27017]

SERVICE_HINTS = {
    21: "ftp", 22: "ssh", 23: "telnet", 25: "smtp", 53: "dns", 80: "http",
    110: "pop3", 143: "imap", 443: "https", 445: "smb", 3000: "http",
    3306: "mysql", 5432: "postgres", 6379: "redis", 8080: "http",
    8081: "http", 8443: "https", 9200: "elasticsearch", 27017: "mongodb",
}

SEVERITY_ORDER = {"critical": 4, "high": 3, "medium": 2, "low": 1, "info": 0}


@dataclass
class Finding:
    title: str
    severity: str  # critical|high|medium|low|info
    technique: str  # ATT&CK id
    evidence: str
    remediation: str
    endpoint: str = ""
    cves: list = field(default_factory=list)  # linked NVD CVEs (M5)

    def as_dict(self) -> dict:
        return {
            "title": self.title, "severity": self.severity,
            "technique": self.technique, "evidence": self.evidence,
            "remediation": self.remediation, "endpoint": self.endpoint,
            "cves": self.cves,
        }


def _severity_from_cvss(score: float | None) -> str:
    if score is None:
        return "medium"
    if score >= 9.0:
        return "critical"
    if score >= 7.0:
        return "high"
    if score >= 4.0:
        return "medium"
    return "low"


def cve_finding_for_banner(server: str | None) -> Finding | None:
    """Link a detected server banner (e.g. 'Apache/2.4.49') to known CVEs (M5).

    Looks the product up in the vulnerability KB (NVD online, cached, with an
    offline snapshot fallback) and returns a finding carrying the CVE list, or
    None when there's no versioned banner or no match.
    """
    if not server or not any(ch.isdigit() for ch in server):
        return None
    # Imported here to avoid a hard dependency at module load.
    from backend.kb import cve as cve_kb

    # Turn a raw banner ("Apache/2.4.71 (Debian)") into a clean product+version
    # query ("Apache 2.4.71") so the NVD keyword search actually matches.
    query = server.split("(")[0].strip().replace("/", " ")
    hits = cve_kb.search_cves(query, limit=5).get("cves", [])
    if not hits:
        return None
    worst = max((c.get("cvss") or 0) for c in hits)
    ids = ", ".join(c.get("id", "") for c in hits[:5])
    return Finding(
        f"Server '{server}' has known CVEs",
        _severity_from_cvss(worst),
        "T1595",
        f"The server banner '{server}' matches {len(hits)} catalogued "
        f"vulnerability(ies) in the NVD: {ids}.",
        "Update the server software to a patched release.",
        cves=hits,
    )


@dataclass
class ScanResult:
    ok: bool
    summary: str
    open_ports: list[dict] = field(default_factory=list)
    findings: list[Finding] = field(default_factory=list)
    data: dict = field(default_factory=dict)


def _host_of(target: str) -> str:
    if "://" in target:
        return urlparse(target).hostname or target
    return target.split(":")[0].split("/")[0]


# ------------------------------------------------------------------ port scan
def _check_port(host: str, port: int, timeout: float = 0.6) -> int | None:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(timeout)
            if s.connect_ex((host, port)) == 0:
                return port
    except OSError:
        return None
    return None


def tcp_port_scan(target: str) -> ScanResult:
    """Real TCP connect() scan over a small common-port list (ATT&CK T1046)."""
    host = _host_of(target)
    open_ports: list[dict] = []
    with ThreadPoolExecutor(max_workers=16) as ex:
        for res in ex.map(lambda p: _check_port(host, p), COMMON_PORTS):
            if res:
                open_ports.append({"port": res, "service": SERVICE_HINTS.get(res, "unknown")})
    open_ports.sort(key=lambda d: d["port"])
    findings = []
    for p in open_ports:
        if p["service"] in {"telnet", "ftp"}:
            findings.append(Finding(
                f"Cleartext service exposed: {p['service']} ({p['port']})",
                "medium", "T1046",
                f"Port {p['port']}/{p['service']} is open and transmits in cleartext.",
                "Disable the service or replace with an encrypted equivalent (e.g. SSH/FTPS).",
            ))
    return ScanResult(
        True,
        f"{len(open_ports)} open port(s): " + ", ".join(str(p["port"]) for p in open_ports),
        open_ports=open_ports, findings=findings,
        data={"host": host, "ports_scanned": len(COMMON_PORTS)},
    )


# ------------------------------------------------------------- http vuln scan
SENSITIVE_PATHS = {
    "/ftp": ("Exposed FTP-style file directory", "high", "T1592"),
    "/ftp/legal.md": ("Readable files under /ftp", "medium", "T1592"),
    "/.git/config": ("Exposed .git repository", "high", "T1592"),
    "/.env": ("Exposed environment file", "critical", "T1552"),
    "/server-status": ("Apache server-status exposed", "medium", "T1592"),
    "/phpinfo.php": ("phpinfo() exposed", "medium", "T1592"),
    "/config.inc.php": ("Config file exposed", "high", "T1552"),
    "/robots.txt": ("robots.txt present", "info", "T1592"),
}


def http_vuln_scan(target: str) -> ScanResult:
    """Active HTTP weakness identification (ATT&CK T1595.002 / T1190 class)."""
    base = target if target.startswith("http") else f"http://{target}"
    base = base.rstrip("/")
    findings: list[Finding] = []
    data: dict = {"checked": []}

    try:
        with httpx.Client(timeout=8.0, follow_redirects=True) as c:
            root = c.get(base + "/")
            hdrs = {k.lower(): v for k, v in root.headers.items()}
            data["server"] = hdrs.get("server")

            # Baseline a definitely-nonexistent path. SPAs (like Juice Shop)
            # serve index.html for ALL unknown routes, which would make every
            # sensitive-path check a false positive. We fingerprint that
            # catch-all response and only flag paths that differ from it.
            try:
                bogus = c.get(base + "/phantom-nope-7f3a9c2e1b")
                base_status = bogus.status_code
                base_len = len(bogus.text or "")
                base_ctype = bogus.headers.get("content-type", "").split(";")[0]
            except httpx.HTTPError:
                base_status, base_len, base_ctype = 404, -1, ""

            def _is_real_hit(r: httpx.Response) -> bool:
                if r.status_code != 200:
                    return False
                ctype = r.headers.get("content-type", "").split(";")[0]
                # A real distinct resource differs from the catch-all in status,
                # content-type, or has a materially different body length.
                if base_status == 200:
                    if ctype != base_ctype:
                        return True
                    return abs(len(r.text or "") - base_len) > 64
                return True

            # 1) Missing security headers.
            for h, sev in (
                ("content-security-policy", "medium"),
                ("x-frame-options", "low"),
                ("strict-transport-security", "low"),
                ("x-content-type-options", "low"),
            ):
                if h not in hdrs:
                    findings.append(Finding(
                        f"Missing security header: {h}", sev, "T1190",
                        f"Response from {base}/ did not set {h}.",
                        f"Set the {h} response header.",
                    ))

            # 2) Insecure cookies.
            for cookie in root.headers.get_list("set-cookie") if hasattr(root.headers, "get_list") else []:
                low = cookie.lower()
                if "httponly" not in low:
                    findings.append(Finding(
                        "Cookie without HttpOnly flag", "medium", "T1539",
                        f"Set-Cookie missing HttpOnly: {cookie[:60]}",
                        "Set HttpOnly (and Secure) on session cookies.",
                    ))

            # 3) Sensitive path exposure.
            for path, (title, sev, tech) in SENSITIVE_PATHS.items():
                try:
                    r = c.get(base + path)
                    data["checked"].append({"path": path, "status": r.status_code})
                    if _is_real_hit(r):
                        if path == "/robots.txt":
                            findings.append(Finding(title, sev, tech,
                                f"{path} -> 200", "Informational only.", path))
                        else:
                            findings.append(Finding(title, sev, tech,
                                f"{path} -> 200 ({len(r.text)} bytes, distinct from catch-all)",
                                "Remove or restrict access to this resource.", path))
                except httpx.HTTPError:
                    pass

            # 4) SQL-error reflection probe (detection only, no exploitation).
            try:
                # A payload that unbalances a typical WHERE clause; a database
                # error in the response is a strong SQL-injection indicator.
                probe = c.get(base + "/rest/products/search", params={"q": "'))"})
                body = (probe.text or "").lower()
                if any(sig in body for sig in ("sqlite_error", "syntax error", "sequelize", "sql syntax")):
                    findings.append(Finding(
                        "SQL injection indicator (error reflected)", "critical", "T1190",
                        "A single-quote query parameter triggered a database error "
                        "in the response — a strong SQL-injection indicator.",
                        "Use parameterized queries; never build SQL from user input.",
                        "/rest/products/search?q='",
                    ))
            except httpx.HTTPError:
                pass

            # 5) Reflected-input (XSS) indicator.
            try:
                marker = "phantomXSS1234"
                r = c.get(base + "/", params={"q": f"<i>{marker}</i>"})
                if f"<i>{marker}</i>" in (r.text or ""):
                    findings.append(Finding(
                        "Reflected input without encoding (possible XSS)", "high", "T1059",
                        "A marker injected in a query parameter was reflected "
                        "unencoded in the HTML response.",
                        "HTML-encode all user input on output; apply a CSP.",
                    ))
            except httpx.HTTPError:
                pass

        findings.sort(key=lambda f: SEVERITY_ORDER.get(f.severity, 0), reverse=True)
        crit = sum(1 for f in findings if f.severity in ("critical", "high"))
        return ScanResult(
            True,
            f"{len(findings)} finding(s) ({crit} high/critical) at {base}",
            findings=findings, data=data,
        )
    except httpx.HTTPError as e:
        return ScanResult(False, f"scan failed: {e}", data=data)

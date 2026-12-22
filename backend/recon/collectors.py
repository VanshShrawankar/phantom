"""Passive OSINT collectors. Each returns a small, JSON-serializable dict and
never raises — failures come back as {"error": "..."} so one failing source
never breaks a recon run.

Sources used (all public / passive):
  * DNS            -> dnspython resolvers
  * WHOIS          -> python-whois
  * subdomains     -> crt.sh certificate transparency logs
  * SSL cert       -> live TLS handshake (a normal client connection)
  * tech stack     -> HTTP response headers of a single GET
  * ASN / hosting  -> Team Cymru DNS-based whois (passive)
  * archive        -> Wayback Machine CDX API
  * public emails  -> emails visible on the site's homepage HTML
  * breach signals -> advisory heuristics from the above (no fabrication)
"""
from __future__ import annotations

import re
import socket
import ssl
from datetime import datetime, timezone
from typing import Any

from backend.recon import http as rhttp

_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")


def _iso(dt: Any) -> str | None:
    if isinstance(dt, list):
        dt = dt[0] if dt else None
    if isinstance(dt, datetime):
        return dt.isoformat()
    return str(dt) if dt else None


# --------------------------------------------------------------------------- DNS
def collect_dns(domain: str) -> dict:
    import dns.resolver

    records: dict[str, list[str]] = {}
    resolver = dns.resolver.Resolver()
    resolver.lifetime = 6.0
    for rtype in ("A", "AAAA", "MX", "NS", "TXT", "CNAME", "SOA"):
        try:
            answers = resolver.resolve(domain, rtype)
            records[rtype] = sorted(r.to_text().strip('"') for r in answers)
        except Exception:
            records[rtype] = []
    has_spf = any("v=spf1" in t for t in records.get("TXT", []))
    has_dmarc = False
    try:
        dmarc = resolver.resolve(f"_dmarc.{domain}", "TXT")
        has_dmarc = any("v=DMARC1" in r.to_text() for r in dmarc)
    except Exception:
        pass
    return {"records": records, "email_auth": {"spf": has_spf, "dmarc": has_dmarc}}


# ------------------------------------------------------------------------- WHOIS
def collect_whois(domain: str) -> dict:
    try:
        import whois

        w = whois.whois(domain)
        return {
            "registrar": w.registrar,
            "created": _iso(w.creation_date),
            "expires": _iso(w.expiration_date),
            "updated": _iso(w.updated_date),
            "name_servers": sorted({n.lower() for n in (w.name_servers or [])})
            if w.name_servers
            else [],
            "org": w.org,
            "country": w.country,
            "emails": sorted({e.lower() for e in (w.emails or [])})
            if w.emails
            else [],
        }
    except Exception as e:  # noqa: BLE001
        return {"error": f"whois lookup failed: {e}"}


# -------------------------------------------------------------------- subdomains
def collect_subdomains(domain: str) -> dict:
    """Passive subdomain enumeration via crt.sh certificate transparency."""
    try:
        resp = rhttp.get(
            f"https://crt.sh/?q=%25.{domain}&output=json", timeout=20.0
        )
        if resp.status_code != 200:
            return {"error": f"crt.sh returned HTTP {resp.status_code}", "subdomains": []}
        seen: set[str] = set()
        for row in resp.json():
            for name in str(row.get("name_value", "")).splitlines():
                name = name.strip().lower().lstrip("*.")
                if name.endswith(domain) and "@" not in name:
                    seen.add(name)
        subs = sorted(seen)
        return {"count": len(subs), "subdomains": subs[:200], "source": "crt.sh"}
    except Exception as e:  # noqa: BLE001
        return {"error": f"subdomain enumeration failed: {e}", "subdomains": []}


# ---------------------------------------------------------------------- SSL cert
def collect_ssl(domain: str) -> dict:
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection((domain, 443), timeout=8.0) as sock:
            with ctx.wrap_socket(sock, server_hostname=domain) as ssock:
                cert = ssock.getpeercert()
                proto = ssock.version()
        subject = dict(x[0] for x in cert.get("subject", []))
        issuer = dict(x[0] for x in cert.get("issuer", []))
        sans = [v for (k, v) in cert.get("subjectAltName", []) if k == "DNS"]
        not_after = cert.get("notAfter")
        days_left = None
        if not_after:
            exp = datetime.strptime(not_after, "%b %d %H:%M:%S %Y %Z").replace(
                tzinfo=timezone.utc
            )
            days_left = (exp - datetime.now(timezone.utc)).days
        return {
            "subject_cn": subject.get("commonName"),
            "issuer": issuer.get("organizationName") or issuer.get("commonName"),
            "valid_from": cert.get("notBefore"),
            "valid_to": not_after,
            "days_until_expiry": days_left,
            "tls_version": proto,
            "san": sans[:50],
        }
    except Exception as e:  # noqa: BLE001
        return {"error": f"TLS inspection failed: {e}"}


# --------------------------------------------------------------------- tech / hdrs
_TECH_SIGNALS = {
    "server": "Web server",
    "x-powered-by": "App framework",
    "via": "Proxy/CDN",
    "x-aspnet-version": "ASP.NET",
    "x-drupal-cache": "Drupal",
    "x-generator": "Generator",
}


def collect_tech(domain: str) -> dict:
    try:
        resp = rhttp.get(f"https://{domain}/", timeout=12.0)
        headers = {k.lower(): v for k, v in resp.headers.items()}
        tech = []
        for h, label in _TECH_SIGNALS.items():
            if h in headers:
                tech.append({"signal": label, "header": h, "value": headers[h]})
        body = resp.text[:60000].lower()
        for marker, name in (
            ("wp-content", "WordPress"),
            ("/_next/", "Next.js"),
            ("react", "React (hint)"),
            ("ng-version", "Angular"),
            ("cf-ray", "Cloudflare"),
        ):
            if marker in body or marker in headers.get("cf-ray", ""):
                tech.append({"signal": "Detected", "header": "body", "value": name})
        security_headers = {
            h: headers.get(h)
            for h in (
                "strict-transport-security",
                "content-security-policy",
                "x-frame-options",
                "x-content-type-options",
            )
        }
        return {
            "status": resp.status_code,
            "final_url": str(resp.url),
            "server": headers.get("server"),
            "technologies": tech,
            "security_headers": security_headers,
            "missing_security_headers": [
                h for h, v in security_headers.items() if not v
            ],
        }
    except Exception as e:  # noqa: BLE001
        return {"error": f"tech fingerprint failed: {e}"}


# -------------------------------------------------------------------- ASN/hosting
def collect_asn(domain: str) -> dict:
    """Resolve the apex A record, then Team Cymru DNS whois for ASN/hosting."""
    try:
        import dns.resolver

        ip = str(dns.resolver.resolve(domain, "A")[0])
        rev = ".".join(reversed(ip.split("."))) + ".origin.asn.cymru.com"
        txt = dns.resolver.resolve(rev, "TXT")[0].to_text().strip('"')
        # Format: "ASN | BGP prefix | CC | registry | allocated"
        parts = [p.strip() for p in txt.split("|")]
        asn = parts[0] if parts else None
        info = {"ip": ip, "asn": asn, "prefix": parts[1] if len(parts) > 1 else None,
                "country": parts[2] if len(parts) > 2 else None}
        if asn:
            try:
                name = dns.resolver.resolve(f"AS{asn}.asn.cymru.com", "TXT")[0]
                info["asn_name"] = name.to_text().strip('"').split("|")[-1].strip()
            except Exception:
                pass
        return info
    except Exception as e:  # noqa: BLE001
        return {"error": f"ASN lookup failed: {e}"}


# ------------------------------------------------------------------------ archive
def collect_archive(domain: str) -> dict:
    try:
        resp = rhttp.get(
            "http://web.archive.org/cdx/search/cdx"
            f"?url={domain}&output=json&limit=5000&collapse=timestamp:4"
            "&fl=timestamp,original",
            timeout=20.0,
        )
        rows = resp.json() if resp.status_code == 200 else []
        snaps = rows[1:] if rows and rows[0] and rows[0][0] == "timestamp" else rows
        times = [r[0] for r in snaps if r]
        return {
            "snapshot_count": len(times),
            "first_seen": min(times) if times else None,
            "last_seen": max(times) if times else None,
            "source": "Wayback Machine",
        }
    except Exception as e:  # noqa: BLE001
        return {"error": f"archive lookup failed: {e}"}


# ----------------------------------------------------------------- public emails
def collect_emails(domain: str, whois_emails: list[str] | None = None) -> dict:
    found: set[str] = set(whois_emails or [])
    try:
        resp = rhttp.get(f"https://{domain}/", timeout=12.0)
        for m in _EMAIL_RE.findall(resp.text[:120000]):
            if m.lower().endswith(domain) or domain in m.lower():
                found.add(m.lower())
    except Exception:
        pass
    return {"emails": sorted(found), "note": "public sources only (homepage + WHOIS)"}


# --------------------------------------------------------------- breach indicators
def breach_indicators(dns_data: dict, tech_data: dict, ssl_data: dict) -> dict:
    """Advisory exposure indicators derived from collected signals.

    This does NOT query any breach database (that needs paid API keys). It
    surfaces honest, derived risk signals and is clearly marked advisory.
    """
    signals = []
    auth = dns_data.get("email_auth", {})
    if not auth.get("spf"):
        signals.append("No SPF record — domain is easier to spoof in phishing.")
    if not auth.get("dmarc"):
        signals.append("No DMARC record — reduced protection against email spoofing.")
    for h in tech_data.get("missing_security_headers", []) or []:
        signals.append(f"Missing security header: {h}.")
    days = ssl_data.get("days_until_expiry")
    if isinstance(days, int) and days < 21:
        signals.append(f"TLS certificate expires in {days} days.")
    return {
        "advisory": True,
        "note": "Derived from public signals; not a breach-database lookup.",
        "indicators": signals,
    }

"""OSINT orchestrator — runs the passive collectors under scope control.

Every collector is a PASSIVE action, so it is permitted against any domain, but
each is still classified and audit-logged through the scope engine. If scope
ever refused a passive step (it won't under current policy), the step is skipped
and recorded rather than executed.
"""
from __future__ import annotations

import re
from typing import Any

from backend.recon import collectors
from backend.recon.surface import build_surface
from backend.safety import scope

_DOMAIN_RE = re.compile(r"^(?=.{1,253}$)([a-z0-9-]{1,63}\.)+[a-z]{2,63}$")


def normalize_domain(raw: str) -> str:
    d = raw.strip().lower()
    d = re.sub(r"^https?://", "", d)
    d = d.split("/")[0].split("@")[-1].split(":")[0]
    return d


def is_valid_domain(domain: str) -> bool:
    return bool(_DOMAIN_RE.match(domain))


def _step(action: str, domain: str, fn, *args) -> Any:
    """Gate a passive collector through scope, then run it."""
    decision = scope.authorize(action, domain, actor="recon")
    if not decision.allowed:
        return {"skipped": True, "reason": decision.reason}
    return fn(*args)


def run_osint(raw_target: str) -> dict:
    domain = normalize_domain(raw_target)
    if not is_valid_domain(domain):
        return {"error": f"'{raw_target}' is not a valid domain name", "domain": domain}

    dns_data = _step("dns_lookup", domain, collectors.collect_dns, domain)
    whois_data = _step("whois", domain, collectors.collect_whois, domain)
    subs = _step("cert_transparency", domain, collectors.collect_subdomains, domain)
    ssl_data = _step("ssl_inspect", domain, collectors.collect_ssl, domain)
    tech = _step("tech_fingerprint_passive", domain, collectors.collect_tech, domain)
    asn = _step("asn_lookup", domain, collectors.collect_asn, domain)
    archive = _step("archive_history", domain, collectors.collect_archive, domain)
    emails = _step(
        "public_email_harvest",
        domain,
        collectors.collect_emails,
        domain,
        whois_data.get("emails", []) if isinstance(whois_data, dict) else [],
    )
    breach = _step(
        "breach_indicator_lookup",
        domain,
        collectors.breach_indicators,
        dns_data if isinstance(dns_data, dict) else {},
        tech if isinstance(tech, dict) else {},
        ssl_data if isinstance(ssl_data, dict) else {},
    )

    data = {
        "domain": domain,
        "dns": dns_data,
        "whois": whois_data,
        "subdomains": subs,
        "ssl": ssl_data,
        "tech": tech,
        "asn": asn,
        "archive": archive,
        "emails": emails,
        "breach": breach,
        "classification": "passive",
        "advisory_notice": (
            "Passive OSINT from public sources only. Advisory, not an "
            "authorization to actively test this target."
        ),
    }
    data["surface"] = build_surface(domain, data)
    return data

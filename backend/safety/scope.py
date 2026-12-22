"""Scope & Safety Engine (Module M0) — PHANTOM's first line of defense.

This module gates EVERY action the platform can take. Design principles:

  * default-deny: anything not explicitly permitted is refused.
  * active actions (scanning, exploitation, brute force, etc.) are allowed
    ONLY against hosts on the authorized allowlist (the isolated local lab).
  * passive actions (public OSINT, normal web requests) are allowed against
    any target, but are still logged.
  * every decision is written to the append-only audit log.

Nothing in the codebase should perform a scan, send an exploit, or launch a
tool without first calling `authorize()`. The scope lock is a core, permanent
feature: there is intentionally no code path that disables it.
"""
from __future__ import annotations

import ipaddress
import re
from dataclasses import dataclass
from enum import Enum
from urllib.parse import urlparse

from backend.config import get_settings
from backend.safety import audit


class ActionClass(str, Enum):
    """How dangerous an action is, which decides what scope it needs."""

    PASSIVE = "passive"  # public info / normal web requests — any target
    ACTIVE = "active"  # scanning, fuzzing, exploitation — allowlist only
    META = "meta"  # internal app actions with no external target


# Verbs that are always treated as ACTIVE (allowlist-only) if they reach a
# target. Kept explicit and conservative: when unsure, classify as ACTIVE.
_ACTIVE_ACTIONS = {
    "port_scan",
    "nmap",
    "service_scan",
    "vuln_scan",
    "nuclei",
    "dir_bruteforce",
    "gobuster",
    "sqlmap",
    "sql_injection",
    "exploit",
    "brute_force",
    "fuzz",
    "whatweb_aggressive",
    "httpx_probe",
    "post_exploit",
    "payload_delivery",
}

_PASSIVE_ACTIONS = {
    "whois",
    "dns_lookup",
    "cert_transparency",
    "subdomain_passive",
    "tech_fingerprint_passive",
    "ssl_inspect",
    "asn_lookup",
    "public_email_harvest",
    "archive_history",
    "breach_indicator_lookup",
    "http_get_public",
    "robots_fetch",
}

_META_ACTIONS = {
    "llm_infer",
    "plan",
    "report_generate",
    "kb_lookup",
    "mentor_query",
}


@dataclass(frozen=True)
class Decision:
    allowed: bool
    classification: ActionClass
    reason: str
    normalized_target: str | None

    def __bool__(self) -> bool:  # lets callers do `if decision:`
        return self.allowed


class ScopeViolation(Exception):
    """Raised by `enforce()` when an action is out of scope."""

    def __init__(self, decision: Decision):
        self.decision = decision
        super().__init__(decision.reason)


def classify(action: str) -> ActionClass:
    """Classify an action verb. Unknown verbs default to ACTIVE (safe)."""
    key = action.strip().lower()
    if key in _META_ACTIONS:
        return ActionClass.META
    if key in _PASSIVE_ACTIONS:
        return ActionClass.PASSIVE
    if key in _ACTIVE_ACTIONS:
        return ActionClass.ACTIVE
    # Default-deny posture: treat anything unrecognized as active so it is
    # held to the strictest scope rules.
    return ActionClass.ACTIVE


def _normalize_host(target: str | None) -> str | None:
    """Extract a bare hostname/IP from a URL or host string."""
    if not target:
        return None
    t = target.strip()
    if "://" in t:
        parsed = urlparse(t)
        host = parsed.hostname or ""
    else:
        # Strip any :port and path fragments.
        host = re.split(r"[/:]", t, maxsplit=1)[0]
    return host.lower() or None


def _is_private_or_local(host: str) -> bool:
    """True if host is a loopback / private / non-routable address or *.local."""
    if host in {"localhost"} or host.endswith(".local"):
        return True
    try:
        ip = ipaddress.ip_address(host)
        return ip.is_private or ip.is_loopback or ip.is_link_local
    except ValueError:
        return False


def is_allowlisted(target: str | None) -> bool:
    """True only if the normalized host is on the authorized allowlist."""
    host = _normalize_host(target)
    if not host:
        return False
    allow = {h.lower() for h in get_settings().ALLOWLIST}
    if host in allow:
        return True
    # Allow subdomains of an allowlisted lab domain (e.g. a.lab.phantom.local).
    for entry in allow:
        if host.endswith("." + entry):
            return True
    return False


def authorize(
    action: str,
    target: str | None = None,
    *,
    actor: str = "system",
    run_id: str | None = None,
) -> Decision:
    """Decide whether `action` against `target` is permitted, and log it.

    This NEVER raises; it returns a Decision and records an audit event.
    Use `enforce()` when you want an exception on refusal.
    """
    classification = classify(action)
    host = _normalize_host(target)

    if classification is ActionClass.META:
        decision = Decision(True, classification, "meta action (no target)", host)

    elif classification is ActionClass.PASSIVE:
        # Passive actions are permitted against any target but still logged.
        decision = Decision(
            True,
            classification,
            "passive action permitted (advisory, rate-limited, robots-aware)",
            host,
        )

    else:  # ACTIVE
        if target is None:
            decision = Decision(
                False,
                classification,
                "active action requires an explicit target; refused (default-deny)",
                None,
            )
        elif is_allowlisted(target):
            extra = "" if _is_private_or_local(host or "") else " (NOTE: not local)"
            decision = Decision(
                True,
                classification,
                f"active action permitted: '{host}' is on the authorized allowlist{extra}",
                host,
            )
        else:
            decision = Decision(
                False,
                classification,
                (
                    f"REFUSED: active action '{action}' against '{host}' — not on "
                    "the authorized allowlist. Active scanning/exploitation is only "
                    "permitted against the isolated local lab."
                ),
                host,
            )

    audit.record(
        action=action,
        target=host,
        decision="allowed" if decision.allowed else "refused",
        classification=classification.value,
        reason=decision.reason,
        actor=actor,
        run_id=run_id,
    )
    return decision


def enforce(
    action: str,
    target: str | None = None,
    *,
    actor: str = "system",
    run_id: str | None = None,
) -> Decision:
    """Like authorize() but raises ScopeViolation when refused."""
    decision = authorize(action, target, actor=actor, run_id=run_id)
    if not decision.allowed:
        raise ScopeViolation(decision)
    return decision

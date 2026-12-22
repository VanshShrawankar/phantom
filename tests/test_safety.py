"""Tests for the M0 Scope & Safety Engine — the core safety guarantee.

These tests assert the non-negotiable behavior from the brief:
  * active actions against non-allowlisted targets are REFUSED and LOGGED,
  * passive actions are permitted against any target (but still logged),
  * the scope lock is always on,
  * unknown actions default to ACTIVE (default-deny).
"""
from __future__ import annotations

import json
import os

import pytest

# Point the audit log at a temp file BEFORE importing the app config cache.
os.environ.setdefault("PHANTOM_AUDIT_LOG", "/tmp/phantom_test_audit.log")

from backend.config import get_settings  # noqa: E402
from backend.safety import audit, scope  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_audit_log(tmp_path, monkeypatch):
    """Isolate each test's audit log."""
    log = tmp_path / "audit.log"
    monkeypatch.setattr(get_settings(), "AUDIT_LOG_PATH", log, raising=False)
    yield log


def _last_event() -> dict:
    events = audit.read_all()
    assert events, "expected at least one audit event"
    return events[-1]


def test_scope_lock_is_always_enabled():
    assert get_settings().SCOPE_LOCK_ENABLED is True


def test_active_action_on_non_allowlisted_target_is_refused_and_logged():
    decision = scope.authorize("port_scan", "example.com")
    assert decision.allowed is False
    assert decision.classification is scope.ActionClass.ACTIVE
    event = _last_event()
    assert event["decision"] == "refused"
    assert event["action"] == "port_scan"
    assert event["target"] == "example.com"
    assert event["classification"] == "active"


def test_active_action_on_allowlisted_lab_target_is_permitted():
    decision = scope.authorize("nmap", "127.0.0.1")
    assert decision.allowed is True
    assert _last_event()["decision"] == "allowed"


def test_active_action_against_url_is_normalized():
    decision = scope.authorize("sqlmap", "http://juice-shop:3000/rest/products")
    assert decision.allowed is True
    assert decision.normalized_target == "juice-shop"


def test_passive_action_allowed_on_any_target_but_logged():
    decision = scope.authorize("whois", "example.com")
    assert decision.allowed is True
    assert decision.classification is scope.ActionClass.PASSIVE
    assert _last_event()["decision"] == "allowed"


def test_unknown_action_defaults_to_active():
    assert scope.classify("some_new_tool") is scope.ActionClass.ACTIVE
    # And is therefore refused against a non-lab host.
    assert scope.authorize("some_new_tool", "example.com").allowed is False


def test_active_action_without_target_is_refused():
    assert scope.authorize("exploit", None).allowed is False


def test_enforce_raises_on_refusal():
    with pytest.raises(scope.ScopeViolation):
        scope.enforce("exploit", "example.com")
    # And does not raise on an allowed action.
    scope.enforce("nmap", "localhost")


def test_subdomain_of_lab_domain_is_allowlisted():
    assert scope.is_allowlisted("api.lab.phantom.local") is True
    assert scope.is_allowlisted("evil.example.com") is False


def test_audit_log_is_valid_jsonl(fresh_audit_log):
    scope.authorize("whois", "example.com")
    scope.authorize("nmap", "localhost")
    raw = fresh_audit_log.read_text().strip().splitlines()
    assert len(raw) == 2
    for line in raw:
        json.loads(line)  # each line parses as JSON

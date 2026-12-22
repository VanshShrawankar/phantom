"""Append-only audit log.

Every safety decision and every action attempt is recorded here. The log is
append-only by discipline: we only ever open files in append mode and never
expose a delete/rewrite API. Each record is a single JSON line (JSONL) so the
log is both human-readable and machine-parseable, and is also mirrored into the
database (see models.AuditEvent) for the UI.
"""
from __future__ import annotations

import json
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from backend.config import get_settings

_LOCK = threading.Lock()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def record(
    action: str,
    target: str | None,
    decision: str,
    classification: str,
    reason: str,
    *,
    actor: str = "system",
    run_id: str | None = None,
    extra: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Append one audit event and return it.

    decision: "allowed" | "refused"
    classification: "passive" | "active" | "meta"
    """
    event = {
        "ts": _now_iso(),
        "actor": actor,
        "run_id": run_id,
        "action": action,
        "target": target,
        "classification": classification,
        "decision": decision,
        "reason": reason,
    }
    if extra:
        event["extra"] = extra

    path: Path = get_settings().AUDIT_LOG_PATH
    line = json.dumps(event, separators=(",", ":"), ensure_ascii=False)
    with _LOCK:
        with path.open("a", encoding="utf-8") as fh:
            fh.write(line + "\n")
    return event


def read_all() -> list[dict[str, Any]]:
    """Read the full audit log (newest last). Used by the API for the UI."""
    path: Path = get_settings().AUDIT_LOG_PATH
    if not path.exists():
        return []
    events: list[dict[str, Any]] = []
    with path.open("r", encoding="utf-8") as fh:
        for raw in fh:
            raw = raw.strip()
            if not raw:
                continue
            try:
                events.append(json.loads(raw))
            except json.JSONDecodeError:
                # A corrupt line never breaks the reader.
                continue
    return events

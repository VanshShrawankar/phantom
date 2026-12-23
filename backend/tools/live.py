"""Live tool execution for the Tool Arsenal (M3).

Some arsenal tools can be *actually run* against an authorized lab target —
not just scope-checked. This runs the real binary when it is installed (e.g.
`nmap`), and otherwise falls back to PHANTOM's built-in, pure-Python active
scan, which performs the same kind of real network probing. Either way the
caller (backend/api/kb_routes.py) scope-gates the request first, so execution
only ever reaches an allowlisted host.
"""
from __future__ import annotations

import shutil
import subprocess

from backend.config import resolve_target
from backend.tools import scanner

# Arsenal tools that have a real local executor wired up.
RUNNABLE = {"nmap"}


def _host(target: str) -> str:
    return scanner._host_of(resolve_target(target))


def run_live(slug: str, target: str) -> dict:
    """Execute a runnable tool against `target`. Caller must have authorized it."""
    if slug == "nmap":
        return _nmap(target)
    return {"ran": False, "reason": f"No live runner is wired up for '{slug}' yet."}


def _nmap(target: str) -> dict:
    host = _host(target)
    exe = shutil.which("nmap")
    if exe:
        cmd = [exe, "-Pn", "-sT", "--top-ports", "50", host]
        try:
            proc = subprocess.run(  # noqa: S603 — fixed args, host is allowlisted
                cmd, capture_output=True, text=True, timeout=90
            )
            output = proc.stdout.strip() or proc.stderr.strip()
            return {
                "ran": True, "engine": "nmap",
                "command": " ".join(cmd),
                "output": output[-6000:],
            }
        except subprocess.TimeoutExpired:
            return {"ran": False, "reason": "nmap timed out after 90s."}
        except OSError as e:
            return {"ran": False, "reason": f"nmap failed to run: {e}"}

    # No nmap binary: PHANTOM's built-in TCP connect scan is a real active scan.
    res = scanner.tcp_port_scan(host)
    lines = "\n".join(
        f"{p['port']}/tcp  open  {p['service']}" for p in res.open_ports
    ) or "No common TCP ports were found open."
    return {
        "ran": True, "engine": "builtin-tcp-scan",
        "command": f"(nmap not installed — ran PHANTOM's built-in TCP connect scan of {host})",
        "output": f"Scanning {host}…\n{lines}\n\n{res.summary}",
    }

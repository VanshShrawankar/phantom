"""Polite, passive HTTP helper for OSINT recon.

All third-party web access goes through here so we can guarantee the passive
contract from the brief: a normal User-Agent, a global rate limit, and
robots.txt awareness. This makes *normal* web requests — it never scans,
fuzzes, or brute-forces.
"""
from __future__ import annotations

import threading
import time
import urllib.robotparser
from functools import lru_cache
from urllib.parse import urlparse

import httpx

from backend.config import get_settings

_rate_lock = threading.Lock()
_last_request_at = 0.0


def _respect_rate_limit() -> None:
    global _last_request_at
    s = get_settings()
    with _rate_lock:
        wait = s.RECON_RATE_LIMIT_SECONDS - (time.monotonic() - _last_request_at)
        if wait > 0:
            time.sleep(wait)
        _last_request_at = time.monotonic()


@lru_cache(maxsize=256)
def _robots_for(scheme: str, host: str) -> urllib.robotparser.RobotFileParser:
    rp = urllib.robotparser.RobotFileParser()
    rp.set_url(f"{scheme}://{host}/robots.txt")
    try:
        with httpx.Client(timeout=6.0) as c:
            resp = c.get(
                f"{scheme}://{host}/robots.txt",
                headers={"User-Agent": get_settings().RECON_USER_AGENT},
            )
        if resp.status_code == 200:
            rp.parse(resp.text.splitlines())
        else:
            rp.parse([])  # no robots => allow
    except httpx.HTTPError:
        rp.parse([])
    return rp


def allowed_by_robots(url: str) -> bool:
    s = get_settings()
    if not s.RESPECT_ROBOTS_TXT:
        return True
    parsed = urlparse(url)
    if not parsed.hostname:
        return True
    rp = _robots_for(parsed.scheme or "https", parsed.hostname)
    return rp.can_fetch(s.RECON_USER_AGENT, url)


def get(url: str, *, timeout: float = 10.0, follow_redirects: bool = True):
    """Perform a single polite GET. Returns the httpx.Response or raises."""
    if not allowed_by_robots(url):
        raise PermissionError(f"robots.txt disallows fetching {url}")
    _respect_rate_limit()
    headers = {"User-Agent": get_settings().RECON_USER_AGENT}
    with httpx.Client(timeout=timeout, follow_redirects=follow_redirects) as c:
        return c.get(url, headers=headers)

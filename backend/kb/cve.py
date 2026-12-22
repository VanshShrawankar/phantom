"""Vulnerability Knowledge Base — match services/products to NVD CVEs.

Online: queries the public NVD CVE API (keyless, rate-limited). Results are
cached on disk. Offline / rate-limited: falls back to a small bundled snapshot
so the UI and the agent always get *something* real rather than nothing.
"""
from __future__ import annotations

import json
import time
from pathlib import Path

import httpx

from backend.config import DATA_DIR, get_settings
from backend.safety import scope

_CACHE = DATA_DIR / "cve_cache.json"
_NVD = "https://services.nvd.nist.gov/rest/json/cves/2.0"

# Small offline snapshot: well-known CVEs keyed by a lowercase product hint.
_SNAPSHOT: dict[str, list[dict]] = {
    "openssl": [
        {"id": "CVE-2014-0160", "cvss": 7.5, "severity": "HIGH",
         "summary": "Heartbleed: OpenSSL TLS heartbeat read overflow discloses memory."},
    ],
    "apache": [
        {"id": "CVE-2021-41773", "cvss": 7.5, "severity": "HIGH",
         "summary": "Apache HTTP Server 2.4.49 path traversal and RCE."},
    ],
    "nginx": [
        {"id": "CVE-2019-20372", "cvss": 5.3, "severity": "MEDIUM",
         "summary": "nginx error_page request smuggling under certain configs."},
    ],
    "php": [
        {"id": "CVE-2019-11043", "cvss": 9.8, "severity": "CRITICAL",
         "summary": "PHP-FPM underflow leading to remote code execution (php-fpm)."},
    ],
    "log4j": [
        {"id": "CVE-2021-44228", "cvss": 10.0, "severity": "CRITICAL",
         "summary": "Log4Shell: JNDI lookup in Log4j2 enables remote code execution."},
    ],
}


def _load_cache() -> dict:
    if _CACHE.exists():
        try:
            return json.loads(_CACHE.read_text())
        except json.JSONDecodeError:
            return {}
    return {}


def _save_cache(cache: dict) -> None:
    _CACHE.write_text(json.dumps(cache))


def _normalize(items: list[dict]) -> list[dict]:
    return sorted(items, key=lambda c: c.get("cvss") or 0, reverse=True)


def search_cves(product: str, *, limit: int = 8, use_network: bool = True) -> dict:
    """Return CVEs for a product string. Classified as a passive KB lookup."""
    key = product.strip().lower()
    scope.authorize("kb_lookup", None, actor="kb")  # meta action, always logged

    cache = _load_cache()
    if key in cache and cache[key].get("ts", 0) > time.time() - 86400:
        return {"product": product, "source": "cache", "cves": cache[key]["cves"]}

    if use_network:
        try:
            resp = httpx.get(
                _NVD,
                params={"keywordSearch": product, "resultsPerPage": limit},
                headers={"User-Agent": get_settings().RECON_USER_AGENT},
                timeout=12.0,
            )
            if resp.status_code == 200:
                cves = []
                for item in resp.json().get("vulnerabilities", [])[:limit]:
                    c = item.get("cve", {})
                    metrics = c.get("metrics", {})
                    cvss, sev = _best_cvss(metrics)
                    descs = c.get("descriptions", [])
                    summary = next(
                        (d["value"] for d in descs if d.get("lang") == "en"), ""
                    )
                    cves.append({
                        "id": c.get("id"), "cvss": cvss, "severity": sev,
                        "summary": summary[:300],
                    })
                cves = _normalize(cves)
                cache[key] = {"ts": time.time(), "cves": cves}
                _save_cache(cache)
                return {"product": product, "source": "nvd", "cves": cves}
        except httpx.HTTPError:
            pass

    # Offline fallback snapshot.
    for hint, cves in _SNAPSHOT.items():
        if hint in key:
            return {"product": product, "source": "offline-snapshot", "cves": cves}
    return {"product": product, "source": "offline-snapshot", "cves": []}


def _best_cvss(metrics: dict) -> tuple[float | None, str | None]:
    for ver in ("cvssMetricV31", "cvssMetricV30", "cvssMetricV2"):
        arr = metrics.get(ver)
        if arr:
            data = arr[0].get("cvssData", {})
            score = data.get("baseScore")
            sev = arr[0].get("baseSeverity") or data.get("baseSeverity")
            return score, sev
    return None, None

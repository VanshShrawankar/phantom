"""Build an attack-surface map (nodes + edges) from recon results.

The map is intentionally simple and UI-friendly: a list of typed nodes and the
edges between them, which the frontend renders as a graph. It is advisory and
describes *exposure*, not a plan to attack a third party.
"""
from __future__ import annotations

from typing import Any


def build_surface(domain: str, data: dict[str, Any]) -> dict:
    nodes: list[dict] = []
    edges: list[dict] = []

    def add(node_id: str, label: str, kind: str, meta: dict | None = None):
        nodes.append({"id": node_id, "label": label, "kind": kind, "meta": meta or {}})

    def link(src: str, dst: str, label: str = ""):
        edges.append({"source": src, "target": dst, "label": label})

    root = f"domain:{domain}"
    add(root, domain, "domain", {"role": "root"})

    dns = data.get("dns", {}).get("records", {})
    for i, ip in enumerate(dns.get("A", [])[:8]):
        nid = f"host:{ip}"
        add(nid, ip, "host")
        link(root, nid, "A")
    for ns in dns.get("NS", [])[:6]:
        nid = f"ns:{ns}"
        add(nid, ns, "nameserver")
        link(root, nid, "NS")
    for mx in dns.get("MX", [])[:6]:
        nid = f"mx:{mx}"
        add(nid, mx.split()[-1] if mx else mx, "mailserver")
        link(root, nid, "MX")

    for sub in data.get("subdomains", {}).get("subdomains", [])[:40]:
        if sub == domain:
            continue
        nid = f"sub:{sub}"
        add(nid, sub, "subdomain")
        link(root, nid, "")

    asn = data.get("asn", {})
    if asn.get("asn"):
        nid = f"asn:{asn['asn']}"
        add(nid, f"AS{asn['asn']} {asn.get('asn_name','')}".strip(), "asn", asn)
        for ip in dns.get("A", [])[:8]:
            link(f"host:{ip}", nid, "hosted-by")

    tech = data.get("tech", {})
    for t in tech.get("technologies", [])[:12]:
        nid = f"tech:{t['value']}"
        if not any(n["id"] == nid for n in nodes):
            add(nid, t["value"], "tech", t)
        link(root, nid, "runs")

    # A rough exposure score for the UI header (advisory).
    score = 0
    score += len(data.get("breach", {}).get("indicators", []))
    score += len(tech.get("missing_security_headers", []) or [])
    exposure = "low" if score <= 1 else "medium" if score <= 4 else "high"

    return {
        "nodes": nodes,
        "edges": edges,
        "summary": {
            "subdomains": data.get("subdomains", {}).get("count", 0),
            "hosts": len(dns.get("A", [])),
            "technologies": len(tech.get("technologies", []) or []),
            "exposure": exposure,
            "advisory_signals": score,
        },
    }

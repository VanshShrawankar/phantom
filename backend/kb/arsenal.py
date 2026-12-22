"""The hacking-tool arsenal catalog (Module M3 data).

Each entry has a short description + a full guide (what / when / how + example)
+ an ATT&CK mapping. The agent drives these in the lab; the UI shows guides and
a scope-gated launch control. Whether a tool can actually launch depends on the
scope engine and which phase the launcher is wired into.
"""
from __future__ import annotations

from dataclasses import asdict, dataclass, field


@dataclass
class ToolGuide:
    slug: str
    name: str
    category: str  # recon | scanning | exploitation | osint | web
    short: str
    attack: list[str]
    what: str
    when: str
    how: str
    example: str
    passive: bool = False  # passive tools may run against any target
    available_phase: str = "P4"  # when the real launcher comes online
    tags: list[str] = field(default_factory=list)


ARSENAL: list[ToolGuide] = [
    ToolGuide(
        "nmap", "Nmap", "scanning",
        "The classic network mapper: discover hosts, open ports and services.",
        ["T1046", "T1595"],
        "Nmap sends crafted packets and interprets the responses to find live "
        "hosts, open ports, and the services/versions behind them.",
        "Early in an engagement, once you have an authorized target, to build a "
        "picture of the attack surface (which services are exposed).",
        "Point it at an IP/host and choose a scan type. Service/version "
        "detection (-sV) tells you what software is listening.",
        "nmap -sV -p- --open 127.0.0.1",
        passive=False, available_phase="P4", tags=["ports", "services"],
    ),
    ToolGuide(
        "httpx", "httpx", "web",
        "Fast HTTP probing: status, titles, tech, and live-host triage.",
        ["T1595", "T1592"],
        "httpx makes HTTP requests across many hosts/paths and summarizes what's "
        "alive and what each endpoint returns.",
        "After host discovery, to quickly see which web services are up and what "
        "they look like.",
        "Feed it hosts/URLs; it reports status codes, titles and detected tech.",
        "httpx -u http://localhost:3000 -title -tech-detect -status-code",
        passive=False, available_phase="P2", tags=["http", "triage"],
    ),
    ToolGuide(
        "whatweb", "WhatWeb", "web",
        "Website fingerprinter: identifies CMS, frameworks, servers.",
        ["T1592"],
        "WhatWeb recognizes web technologies from headers, cookies, and page "
        "content using a large signature set.",
        "When you need to know what a web app is built on before choosing an "
        "approach.",
        "Run it against a URL; it prints detected technologies and versions.",
        "whatweb http://localhost:3000",
        passive=False, available_phase="P4", tags=["fingerprint"],
    ),
    ToolGuide(
        "nuclei", "Nuclei", "scanning",
        "Template-based vulnerability scanner driven by a huge community library.",
        ["T1595.002", "T1190"],
        "Nuclei runs YAML templates that each check for a specific issue "
        "(misconfig, exposure, known CVE) and reports matches.",
        "After fingerprinting, to check for known vulnerabilities and exposures "
        "at scale.",
        "Select templates (or run all) against a target list; review the "
        "matched findings by severity.",
        "nuclei -u http://localhost:3000 -severity critical,high",
        passive=False, available_phase="P4", tags=["cve", "templates"],
    ),
    ToolGuide(
        "gobuster", "Gobuster", "web",
        "Brute-forces hidden paths, directories, and DNS subdomains.",
        ["T1595", "T1592"],
        "Gobuster requests many candidate paths from a wordlist and reports "
        "which ones exist.",
        "When you suspect there are unlinked endpoints (admin panels, backups) "
        "worth discovering.",
        "Give it a URL and a wordlist; it reports found paths with status codes.",
        "gobuster dir -u http://localhost:3000 -w common.txt",
        passive=False, available_phase="P4", tags=["content-discovery"],
    ),
    ToolGuide(
        "sqlmap", "sqlmap", "exploitation",
        "Automated SQL-injection detection and exploitation.",
        ["T1190"],
        "sqlmap probes parameters for SQL injection and, where found, can "
        "extract data or escalate — a powerful, intrusive tool.",
        "Only against authorized targets you own, when you suspect an injectable "
        "parameter.",
        "Point it at a URL/parameter; it tests injection techniques and reports "
        "what's exploitable.",
        "sqlmap -u 'http://localhost:3000/rest/products/search?q=1' --batch",
        passive=False, available_phase="P5", tags=["sqli", "database"],
    ),
    ToolGuide(
        "theHarvester", "theHarvester", "osint",
        "Passive OSINT: emails, names, subdomains from public sources.",
        ["T1589", "T1596"],
        "theHarvester queries public sources (search engines, certificate data) "
        "to collect emails, hosts and names for a domain.",
        "At the very start of recon, to understand an organization's public "
        "footprint — without touching their systems.",
        "Give it a domain and sources; it aggregates public intelligence.",
        "theHarvester -d example.com -b crtsh,bing",
        passive=True, available_phase="P1", tags=["emails", "subdomains"],
    ),
    ToolGuide(
        "amass", "Amass", "osint",
        "In-depth DNS/subdomain enumeration and attack-surface mapping.",
        ["T1590", "T1596"],
        "Amass combines passive sources and active DNS techniques to enumerate "
        "subdomains and map external attack surface.",
        "When you need a thorough map of a domain's subdomains and related infra.",
        "Run in passive mode for OSINT-only; results feed an attack-surface map.",
        "amass enum -passive -d example.com",
        passive=True, available_phase="P1", tags=["subdomains", "dns"],
    ),
]


def list_arsenal() -> list[dict]:
    return [asdict(t) for t in ARSENAL]


def get_tool(slug: str) -> dict | None:
    for t in ARSENAL:
        if t.slug == slug:
            return asdict(t)
    return None

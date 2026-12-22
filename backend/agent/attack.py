"""Minimal MITRE ATT&CK technique catalog used to tag agent steps.

Offline snapshot of the techniques PHANTOM uses, so every step the agent takes
maps to a real ATT&CK technique ID even without network access. Expanded as
more phases add capabilities.
"""
from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class Technique:
    id: str
    name: str
    tactic: str


ATTACK: dict[str, Technique] = {
    "T1595": Technique("T1595", "Active Scanning", "Reconnaissance"),
    "T1595.002": Technique("T1595.002", "Vulnerability Scanning", "Reconnaissance"),
    "T1592": Technique("T1592", "Gather Victim Host Information", "Reconnaissance"),
    "T1590": Technique("T1590", "Gather Victim Network Information", "Reconnaissance"),
    "T1589": Technique("T1589", "Gather Victim Identity Information", "Reconnaissance"),
    "T1596": Technique("T1596", "Search Open Technical Databases", "Reconnaissance"),
    "T1590.002": Technique("T1590.002", "DNS", "Reconnaissance"),
    "T1583.006": Technique("T1583.006", "Web Services", "Resource Development"),
    "T1046": Technique("T1046", "Network Service Discovery", "Discovery"),
    "T1190": Technique("T1190", "Exploit Public-Facing Application", "Initial Access"),
    "T1210": Technique("T1210", "Exploitation of Remote Services", "Lateral Movement"),
    "T1119": Technique("T1119", "Automated Collection", "Collection"),
    "T1005": Technique("T1005", "Data from Local System", "Collection"),
    "T1078": Technique("T1078", "Valid Accounts", "Initial Access / Persistence"),
}


def get(tid: str) -> Technique:
    return ATTACK.get(
        tid, Technique(tid, "Unknown Technique", "Unknown")
    )

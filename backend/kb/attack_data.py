"""Offline MITRE ATT&CK tactic/technique reference for the Knowledge Base.

This is a curated snapshot (not the full matrix) covering the tactics PHANTOM
touches, so the KB works with no network. It complements agent/attack.py by
adding descriptions and mitigations for the UI and the mentor.
"""
from __future__ import annotations

TACTICS = [
    ("TA0043", "Reconnaissance", "Gathering information to plan operations."),
    ("TA0042", "Resource Development", "Establishing resources to support operations."),
    ("TA0001", "Initial Access", "Getting into the network."),
    ("TA0007", "Discovery", "Figuring out the environment."),
    ("TA0008", "Lateral Movement", "Moving through the environment."),
    ("TA0009", "Collection", "Gathering data of interest."),
    ("TA0004", "Privilege Escalation", "Gaining higher-level permissions."),
]

TECHNIQUES = {
    "T1595": {
        "name": "Active Scanning",
        "tactic": "Reconnaissance",
        "description": "Adversaries probe infrastructure via network traffic to gather information.",
        "mitigation": "Minimize exposed services; monitor for scanning patterns.",
    },
    "T1592": {
        "name": "Gather Victim Host Information",
        "tactic": "Reconnaissance",
        "description": "Collecting details about hosts (software, configuration).",
        "mitigation": "Reduce information leakage in banners and error pages.",
    },
    "T1190": {
        "name": "Exploit Public-Facing Application",
        "tactic": "Initial Access",
        "description": "Using a weakness in an internet-facing app to gain access.",
        "mitigation": "Patch promptly; WAF; input validation; least privilege.",
    },
    "T1210": {
        "name": "Exploitation of Remote Services",
        "tactic": "Lateral Movement",
        "description": "Exploiting a service to move laterally.",
        "mitigation": "Segment networks; patch; disable unused services.",
    },
    "T1078": {
        "name": "Valid Accounts",
        "tactic": "Initial Access",
        "description": "Using legitimate credentials to gain access.",
        "mitigation": "MFA; strong password policy; monitor logins.",
    },
    "T1190.sqli": {
        "name": "SQL Injection (via T1190)",
        "tactic": "Initial Access",
        "description": "Injecting SQL through unsanitized input to read/alter data or bypass auth.",
        "mitigation": "Parameterized queries; input validation; least-privilege DB users.",
    },
}

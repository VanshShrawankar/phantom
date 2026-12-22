"""PDF report generation (Module M7) using ReportLab.

Two report types:
  * build_run_report(run)  -> a pentest-style report for an agent run.
  * build_osint_report(data) -> an advisory OSINT report for a recon run.

Both open with an authorization/scope statement and follow a PTES / MITRE
ATT&CK-aligned structure: exec summary, methodology, findings (with severity),
attack path, evidence, remediation.
"""
from __future__ import annotations

import io
from datetime import datetime, timezone

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import (
    HRFlowable,
    ListFlowable,
    ListItem,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

SEV_COLORS = {
    "critical": colors.HexColor("#ff3b4e"),
    "high": colors.HexColor("#ff7849"),
    "medium": colors.HexColor("#f5a623"),
    "low": colors.HexColor("#22d3ee"),
    "info": colors.HexColor("#8b949e"),
}
_SEV_ORDER = {"critical": 4, "high": 3, "medium": 2, "low": 1, "info": 0}


def _styles():
    s = getSampleStyleSheet()
    s.add(ParagraphStyle("PhTitle", parent=s["Title"], fontSize=24, textColor=colors.HexColor("#0d1117")))
    s.add(ParagraphStyle("PhH2", parent=s["Heading2"], textColor=colors.HexColor("#0d1117"),
                         spaceBefore=14, spaceAfter=6))
    s.add(ParagraphStyle("PhBody", parent=s["BodyText"], fontSize=10, leading=14, alignment=TA_LEFT))
    s.add(ParagraphStyle("PhMono", parent=s["BodyText"], fontName="Courier", fontSize=8,
                         textColor=colors.HexColor("#444")))
    s.add(ParagraphStyle("PhNotice", parent=s["BodyText"], fontSize=9, leading=13,
                         textColor=colors.HexColor("#8a4b00"), backColor=colors.HexColor("#fff6e6")))
    return s


def _doc(buf: io.BytesIO, title: str) -> SimpleDocTemplate:
    return SimpleDocTemplate(
        buf, pagesize=A4, title=title, author="PHANTOM",
        leftMargin=18 * mm, rightMargin=18 * mm, topMargin=18 * mm, bottomMargin=18 * mm,
    )


def _header(story, s, kicker: str, title: str) -> None:
    story.append(Paragraph(f"<font color='#22a7bf'>⬡ PHANTOM</font> · {kicker}", s["PhBody"]))
    story.append(Paragraph(title, s["PhTitle"]))
    story.append(Spacer(1, 4))
    story.append(HRFlowable(width="100%", color=colors.HexColor("#22d3ee"), thickness=1.5))
    story.append(Spacer(1, 10))


def _scope_notice(story, s, target: str, authorized: bool) -> None:
    status = "AUTHORIZED (allowlisted lab target)" if authorized else "ADVISORY / PASSIVE ONLY"
    story.append(Paragraph(
        f"<b>Authorization &amp; Scope.</b> This report concerns <b>{target}</b>. "
        f"Engagement classification: <b>{status}</b>. Active testing was performed "
        "only against authorized, isolated lab targets. All actions were gated by "
        "PHANTOM's scope engine and recorded in an append-only audit log. "
        "Third-party reconnaissance, where present, was passive and advisory only.",
        s["PhNotice"],
    ))
    story.append(Spacer(1, 10))


def build_run_report(run: dict) -> bytes:
    s = _styles()
    buf = io.BytesIO()
    doc = _doc(buf, f"PHANTOM Run Report {run.get('run_id','')}")
    story: list = []
    data = run.get("data", {}) or {}
    findings = data.get("findings", []) or []
    findings = [f for f in findings if isinstance(f, dict) and f.get("severity")]
    findings.sort(key=lambda f: _SEV_ORDER.get(f.get("severity", "info"), 0), reverse=True)

    _header(story, s, f"{run.get('mode','recon').title()} Report", run.get("target", ""))
    _scope_notice(story, s, run.get("target", ""), authorized=True)

    # Exec summary
    story.append(Paragraph("Executive Summary", s["PhH2"]))
    counts = {sv: sum(1 for f in findings if f.get("severity") == sv) for sv in _SEV_ORDER}
    story.append(Paragraph(
        data.get("summary")
        or f"Autonomous {run.get('mode')} run against {run.get('target')}.",
        s["PhBody"],
    ))
    story.append(Spacer(1, 6))
    sev_table = [["Critical", "High", "Medium", "Low", "Info"],
                 [counts["critical"], counts["high"], counts["medium"], counts["low"], counts["info"]]]
    t = Table(sev_table, colWidths=[34 * mm] * 5)
    t.setStyle(TableStyle([
        ("FONT", (0, 0), (-1, 0), "Helvetica-Bold", 9),
        ("FONT", (0, 1), (-1, 1), "Helvetica-Bold", 14),
        ("TEXTCOLOR", (0, 0), (0, 1), SEV_COLORS["critical"]),
        ("TEXTCOLOR", (1, 0), (1, 1), SEV_COLORS["high"]),
        ("TEXTCOLOR", (2, 0), (2, 1), SEV_COLORS["medium"]),
        ("TEXTCOLOR", (3, 0), (3, 1), SEV_COLORS["low"]),
        ("TEXTCOLOR", (4, 0), (4, 1), SEV_COLORS["info"]),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("BOX", (0, 0), (-1, -1), 0.5, colors.HexColor("#dddddd")),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#eeeeee")),
        ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    story.append(t)

    # Methodology
    story.append(Paragraph("Methodology", s["PhH2"]))
    story.append(Paragraph(
        "PHANTOM follows a PTES-aligned flow (reconnaissance → scanning → "
        "exploitation → post-exploitation), mapping each step to MITRE ATT&amp;CK "
        "techniques. The agent plans, acts through scope-gated tools, observes "
        "results, and self-corrects on failure.", s["PhBody"]))

    # Attack path
    chain = data.get("chain", []) or []
    if chain:
        story.append(Paragraph("Attack Path", s["PhH2"]))
        items = [ListItem(Paragraph(
            f"<b>{c.get('label','')}</b> "
            f"<font color='#888'>({c.get('technique','') or c.get('kind','')})</font>",
            s["PhBody"])) for c in chain]
        story.append(ListFlowable(items, bulletType="1"))

    # Findings
    story.append(Paragraph("Findings", s["PhH2"]))
    if not findings:
        story.append(Paragraph("No security findings were recorded for this run.", s["PhBody"]))
    for i, f in enumerate(findings, 1):
        sev = f.get("severity", "info")
        story.append(Paragraph(
            f"<font color='#{SEV_COLORS[sev].hexval()[2:]}'><b>[{sev.upper()}]</b></font> "
            f"{i}. {f.get('title','')} "
            f"<font color='#888' size=8>({f.get('technique','')})</font>", s["PhBody"]))
        if f.get("endpoint"):
            story.append(Paragraph(f"Endpoint: {f['endpoint']}", s["PhMono"]))
        if f.get("evidence"):
            story.append(Paragraph(f"<b>Evidence:</b> {f['evidence']}", s["PhBody"]))
        if f.get("remediation"):
            story.append(Paragraph(f"<b>Remediation:</b> {f['remediation']}", s["PhBody"]))
        story.append(Spacer(1, 6))

    story.append(Spacer(1, 10))
    story.append(HRFlowable(width="100%", color=colors.HexColor("#dddddd")))
    story.append(Paragraph(
        f"Generated by PHANTOM on {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')} "
        f"· run {run.get('run_id','')} · model {run.get('model','')}. "
        "Authorized lab use only.", s["PhMono"]))

    doc.build(story)
    return buf.getvalue()


def build_osint_report(data: dict) -> bytes:
    s = _styles()
    buf = io.BytesIO()
    domain = data.get("domain", "")
    doc = _doc(buf, f"PHANTOM OSINT Report {domain}")
    story: list = []
    _header(story, s, "Passive OSINT Report", domain)
    _scope_notice(story, s, domain, authorized=False)

    surface = data.get("surface", {}).get("summary", {})
    story.append(Paragraph("Executive Summary", s["PhH2"]))
    story.append(Paragraph(
        f"Passive reconnaissance of <b>{domain}</b> from public sources. "
        f"Exposure assessment: <b>{str(surface.get('exposure','')).upper()}</b>. "
        f"{surface.get('subdomains',0)} subdomain(s), {surface.get('hosts',0)} host(s), "
        f"{surface.get('technologies',0)} technologies observed. This report is "
        "advisory only.", s["PhBody"]))

    story.append(Paragraph("Exposure Indicators", s["PhH2"]))
    inds = data.get("breach", {}).get("indicators", []) or []
    if inds:
        story.append(ListFlowable([ListItem(Paragraph(x, s["PhBody"])) for x in inds]))
    else:
        story.append(Paragraph("No advisory indicators derived from public signals.", s["PhBody"]))

    story.append(Paragraph("Infrastructure", s["PhH2"]))
    asn = data.get("asn", {})
    dns = data.get("dns", {}).get("records", {})
    story.append(Paragraph(
        f"IP: {asn.get('ip','—')} · ASN: {asn.get('asn','—')} "
        f"({asn.get('asn_name','—')}) · A records: {', '.join(dns.get('A', [])) or '—'}",
        s["PhBody"]))
    auth = data.get("dns", {}).get("email_auth", {})
    story.append(Paragraph(
        f"Email authentication — SPF: {'present' if auth.get('spf') else 'MISSING'}, "
        f"DMARC: {'present' if auth.get('dmarc') else 'MISSING'}.", s["PhBody"]))

    subs = data.get("subdomains", {}).get("subdomains", []) or []
    if subs:
        story.append(Paragraph("Subdomains (certificate transparency)", s["PhH2"]))
        story.append(Paragraph(", ".join(subs[:60]), s["PhMono"]))

    story.append(Spacer(1, 10))
    story.append(HRFlowable(width="100%", color=colors.HexColor("#dddddd")))
    story.append(Paragraph(
        f"Generated by PHANTOM on {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}. "
        "Passive, advisory, public-sources-only.", s["PhMono"]))

    doc.build(story)
    return buf.getvalue()

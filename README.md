<div align="center">

# ⬡ PHANTOM

**Autonomous AI Red-Team Platform — for authorized lab use only**

An AI agent that plans, recons, finds, and (in an isolated lab) exploits
security weaknesses by itself — shown live in a cyber command-center UI.

</div>

---

> ⚠️ **Authorized use only.** Active scanning and exploitation run *only* against
> the isolated local practice lab on the allowlist. Everything else is refused
> and logged. Read [`docs/ETHICS.md`](docs/ETHICS.md) before using PHANTOM.

## What it is

Skilled penetration testers are scarce and expensive, so systems get tested too
rarely and stay exposed. PHANTOM is a proof-of-concept that an autonomous AI
agent can make security testing faster and continuous. It also does passive
OSINT recon on any domain (advisory only), ships a hacking-tool arsenal with
guides, a benchmark harness, PDF reporting, and an AI mentor.

## Status — v1.0 ✅

All phases complete. 52 passing tests.

| Phase | Delivered |
|---|---|
| **0** | Skeleton · lab · **Scope & Safety Engine** · audit log · UI shell |
| **1** | Passive OSINT recon (9 collectors) + attack-surface map |
| **2** | Swappable LLM client + autonomous agent loop + live run view |
| **3** | Tool arsenal (guides + ATT&CK + scope-gated launch) + CVE/ATT&CK KB |
| **4** | Active scanning + vulnerability identification (lab only) |
| **5** | Exploitation + self-correction + chaining + post-exploitation |
| **6** | Cinematic cyber command-center UI |
| **7** | Benchmark harness + Recharts scoreboard |
| **8** | PDF reports + grounded AI mentor |
| **9** | Repeatable end-to-end demo + docs |

**See it in 30 seconds:** start the lab, then `python scripts/demo.py` — the
agent recons, finds a SQL-injection flaw, exploits it to log in as the Juice
Shop admin (recovering from a failed payload), and writes a PDF report. Full
walkthrough in [`docs/DEMO.md`](docs/DEMO.md).

## Quick start (local dev)

**1. Backend** (Python 3.11+):

```bash
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload       # http://localhost:8000/docs
```

**2. Frontend** (Node 18+):

```bash
cd frontend && npm install && npm run dev   # http://localhost:5173
```

**3. Practice lab** (Docker):

```bash
docker compose -f lab/docker-compose.yml up -d
# OWASP Juice Shop -> http://localhost:3000
# DVWA             -> http://localhost:8081  (admin / password)
docker compose -f lab/docker-compose.yml down   # to stop
```

**Everything at once** (app + DB + lab):

```bash
docker compose up
```

## Tests

```bash
source .venv/bin/activate && python -m pytest
```

## Screens

A dark "cyber command center": Command Center dashboard · Target & Scope manager
(live AUTHORIZED/BLOCKED) · the **Agent Run** hero (self-building attack-path
graph + streaming agent-brain terminal + ATT&CK timeline) · Recon/OSINT ·
Tool Arsenal · Benchmark scoreboard · Reports · AI Mentor. Open
`http://localhost:5173` after starting the dev servers to view them live.

## Architecture

```
backend/
  safety/    M0 scope engine + append-only audit log  (gates everything)
  agent/     LLM client · observe-think-act loop · tools · plan · exploit · mentor
  recon/     passive OSINT collectors + attack-surface map
  tools/     active scanners (port scan, web vuln ID) · exploit (SQLi chain)
  kb/         tool arsenal · CVE (NVD + offline) · ATT&CK reference
  bench/      fixed challenge suite + scorecard
  reports/    ReportLab PDF generation
  api/        REST + WebSocket routers
frontend/    React + Vite + TS + Tailwind + Framer Motion + Recharts
lab/          Juice Shop + DVWA (intentionally vulnerable, loopback-only)
docs/         ETHICS · DECISIONS · LEARNINGS · DEMO
tests/        pytest (52 tests)
```

## The modules (M0–M9)

M0 scope/safety · M1 autonomous agent core · M2 recon · M3 arsenal · M4
attack-path viz · M5 CVE/ATT&CK KB · M6 benchmark · M7 reporting · M8 dashboard ·
M9 AI mentor. See [`docs/LEARNINGS.md`](docs/LEARNINGS.md) for a plain-language
walkthrough of each phase.

## The safety model

Every action passes through the **Scope & Safety Engine** first:

- **passive** (public OSINT) — allowed against any target, still logged,
- **active** (scan / exploit) — allowed **only** against the allowlisted lab,
- **unknown** — treated as active (default-deny).

Every decision is written to an append-only audit log. See
[`docs/ETHICS.md`](docs/ETHICS.md) and [`docs/DECISIONS.md`](docs/DECISIONS.md).

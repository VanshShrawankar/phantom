<div align="center">

# ⬡ PHANTOM

**Autonomous AI Red-Team Platform — for authorized lab use only**

An AI agent that plans, recons, finds, and (in an isolated lab) exploits
security weaknesses by itself — shown live in a clean, simple dashboard.

![Python](https://img.shields.io/badge/Python-3.11-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-compose-2496ED?logo=docker&logoColor=white)
![Local LLM](https://img.shields.io/badge/LLM-Ollama%20(local)-000000)
![MITRE ATT&CK](https://img.shields.io/badge/MITRE-ATT%26CK-E8524A)
![CI](https://github.com/VanshShrawankar/phantom/actions/workflows/ci.yml/badge.svg)
![Tests](https://img.shields.io/badge/tests-67%20passing-2ea44f)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

</div>

---

> ⚠️ **Authorized use only.** Active scanning and exploitation run *only* against
> the isolated local practice lab on the allowlist. Everything else is refused
> and logged. Read [`docs/ETHICS.md`](docs/ETHICS.md) before using PHANTOM.

## A look at it

| | |
|---|---|
| ![Overview](docs/images/overview.png) | ![Recon & attack path](docs/images/attack.png) |
| **Overview** — status, severity breakdown, one Start/Pause button. | **Recon & attack path** — the chain Phantom drives, step by step, with findings attached. |
| ![Findings](docs/images/findings.png) | ![Benchmark](docs/images/benchmark.png) |
| **Findings** — every issue, worst first, each explained in plain language. | **Benchmark** — a fixed lab suite, scored and labelled AI-driven or scripted. |
| ![Tool arsenal](docs/images/arsenal.png) | ![Safety & scope](docs/images/scope.png) |
| **Tool arsenal** — real tools with guides; some run (scope-gated) against the lab. | **Safety & scope** — the allowlist and the default-deny engine that gates every action. |

<details><summary>More screens: AI mentor, reports, the first-run gate</summary>

| | |
|---|---|
| ![AI mentor](docs/images/mentor.png) | ![Reports](docs/images/reports.png) |
| **AI mentor** — grounded answers from the CVE/ATT&CK knowledge base. | **Reports** — past runs, each exportable as a PDF. |
| ![Authorized-use gate](docs/images/gate.png) | |
| **First-run gate** — you must acknowledge authorized-lab-only use before anything runs. | |

</details>

## What it is

Skilled penetration testers are scarce and expensive, so systems get tested too
rarely and stay exposed. PHANTOM is a proof-of-concept that an autonomous AI
agent can make security testing faster and continuous. It also does passive
OSINT recon on any domain (advisory only), ships a hacking-tool arsenal with
guides, a benchmark harness, PDF reporting, and an AI mentor.

## Status — v1.0 ✅

All phases complete. 67 passing tests. The agent is genuinely LLM-driven when a
local model (Ollama) is available — it picks each next tool from the allowed set
and adapts to results — and falls back to a scripted plan, clearly labelled, when
no model is present.

| Phase | Delivered |
|---|---|
| **0** | Skeleton · lab · **Scope & Safety Engine** · audit log · UI shell |
| **1** | Passive OSINT recon (9 collectors) + attack-surface map |
| **2** | Swappable LLM client + autonomous agent loop + live run view |
| **3** | Tool arsenal (guides + ATT&CK + scope-gated launch) + CVE/ATT&CK KB |
| **4** | Active scanning + vulnerability identification (lab only) |
| **5** | Exploitation + self-correction + chaining + post-exploitation |
| **6** | Dashboard UI (since redesigned to be simpler) |
| **7** | Benchmark harness + scoreboard |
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

- **Overview**: what Phantom is doing, what it found and what to do next, with
  one Start / Pause / Resume button
- **Recon & Attack Path**: the path as it builds, plus the MITRE ATT&CK timeline,
  the live agent log, tool outputs and passive domain recon
- **Findings**: click an issue to see what it means and how to fix it
- **Tool Arsenal** and **AI Mentor**
- **More**: Reports, Benchmark and Safety & scope (the allowlist and scope checks)

Pause really stops the agent: the current step finishes, then nothing touches
the target until you resume. Closing or refreshing the page while paused ends
the run and saves it as "stopped".

Open `http://localhost:5173` after starting the dev servers.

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
frontend/    React + Vite + TS + Tailwind + Framer Motion
lab/          Juice Shop + DVWA (intentionally vulnerable, loopback-only)
docs/         ETHICS · DECISIONS · LEARNINGS · DEMO
tests/        pytest (67 tests)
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

## License

[MIT](LICENSE) © 2026 Vansh Shrawankar. Use it only against systems you own or are authorized to test.

## Author

Built by **Vansh Shrawankar** — final-year B.Tech CSE (Cybersecurity), Bennett University.
[Portfolio](https://vansh-shrawankar.vercel.app) · [LinkedIn](https://www.linkedin.com/in/vansh-shrawankar-3111aa28a/) · [Sentinel, the blue-team counterpart](https://github.com/VanshShrawankar/-sentinel-ai-soc)

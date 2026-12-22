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

## Status

| Phase | Scope | State |
|---|---|---|
| **0** | Skeleton · lab · **Scope & Safety Engine** · UI shell | ✅ done |
| 1 | Passive OSINT recon + attack-surface map | ⏳ next |
| 2–9 | Agent loop, arsenal, active scan/exploit, reports, benchmark, demo | ⏳ |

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

## Architecture

```
backend/   FastAPI · safety engine (M0) · agent · recon · tools · kb · reports
frontend/  React + Vite + TS + Tailwind cyber command center
lab/        Juice Shop + DVWA (intentionally vulnerable, loopback-only)
docs/       ETHICS · DECISIONS · LEARNINGS · (DEMO)
tests/      pytest
```

## The safety model

Every action passes through the **Scope & Safety Engine** first:

- **passive** (public OSINT) — allowed against any target, still logged,
- **active** (scan / exploit) — allowed **only** against the allowlisted lab,
- **unknown** — treated as active (default-deny).

Every decision is written to an append-only audit log. See
[`docs/ETHICS.md`](docs/ETHICS.md) and [`docs/DECISIONS.md`](docs/DECISIONS.md).

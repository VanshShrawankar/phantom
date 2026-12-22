# PHANTOM — Demo Guide

A repeatable, end-to-end demo where the autonomous agent solves an OWASP Juice
Shop challenge live: it recons, scans, finds a SQL-injection flaw, exploits it
to log in as the admin **without a password**, recovers from a failed payload
along the way, and proves post-exploitation access — then writes a PDF report.

> **Authorized lab only.** Everything runs against the local, isolated practice
> lab on the allowlist. The same commands pointed at any other target are
> refused by the scope engine. See [ETHICS.md](ETHICS.md).

## 0. Prerequisites

- Docker, Python 3.11+, Node 18+.
- (Optional) [Ollama](https://ollama.com) with `ollama pull qwen2.5:7b` for real
  LLM narration. Without it, PHANTOM uses its built-in offline reasoner and the
  demo still runs identically.

## 1. Start the lab

```bash
docker compose -f lab/docker-compose.yml up -d
# Juice Shop -> http://localhost:3000   DVWA -> http://localhost:8081
```

## 2a. The 30-second terminal demo (no UI needed)

```bash
python3.11 -m venv .venv && source .venv/bin/activate
pip install -r backend/requirements.txt
python scripts/demo.py
```

You'll see the agent plan 7 steps, narrate each one (mapped to MITRE ATT&CK),
self-correct past a failed SQLi payload, authenticate as `admin@juice-sh.op`,
and perform read-only post-exploitation. A PDF lands at `data/demo-report.pdf`.

## 2b. The full cinematic demo (the real showpiece)

Terminal 1 — backend:

```bash
source .venv/bin/activate
uvicorn backend.main:app        # http://localhost:8000/docs
```

Terminal 2 — frontend:

```bash
cd frontend && npm install && npm run dev   # http://localhost:5173
```

Then in the browser:

1. **Command Center** — system status, recent runs, the scope lock engaged.
2. **Target & Scope** — try `port_scan → example.com` and watch it get
   **BLOCKED + logged**; `nmap → juice-shop` is **AUTHORIZED**.
3. **Agent Run** (the hero screen) — pick **Juice Shop**, choose **Exploit**,
   hit launch. Watch:
   - the **attack-path graph** build itself (active node pulsing green),
   - the **agent-brain terminal** stream reasoning + commands in real time,
   - the **ATT&CK timeline** fill, and weakness nodes appear colored by severity.
4. **Recon** — run passive OSINT on any domain; see the attack-surface map.
5. **Arsenal** — browse tool guides; check a scope-gated launch.
6. **Benchmark** — click "run benchmark" → 7/7 scoreboard.
7. **Reports** — download the run PDF.
8. **AI Mentor** — pick the run as context and ask "explain the findings from
   this run"; ask about a made-up thing and watch it refuse to fabricate.

## 3. The money shot

The exploit step shows **self-correction**: the first SQLi payload
(`' OR '1'='1`) is rejected, the agent adapts to `' OR 1=1--`, and logs in as
the Juice Shop admin — a real, famous, legal-in-lab vulnerability — then uses the
stolen session token to reach authenticated endpoints (read-only).

## Reset

```bash
docker compose -f lab/docker-compose.yml down
rm -f data/phantom.db data/audit.log   # optional: clear run history
```

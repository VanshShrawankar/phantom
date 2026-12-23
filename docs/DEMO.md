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

## 2b. The full demo in the browser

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

1. **Overview**: pick **Juice Shop** as the target, choose **Exploit** and press
   **Start exploit**. The four stages fill in and the issues are counted by
   severity. You can **Pause** and **Resume** (without an AI model a run only
   takes a second or two, so be quick).
2. **Recon & Attack Path**: see the path the agent took, with issues hanging
   under the step that found them. Below it are the MITRE ATT&CK timeline and
   the agent's live log, with tool outputs one tab away. You can also run passive recon on a
   domain here.
3. **Findings**: click a card for a plain-English explanation and the fix.
4. **Tool Arsenal**: browse tool guides; check a scope-gated launch.
5. **AI Mentor**: ask it to explain the findings from the run. This needs Ollama
   running; without it you get a generic offline reply.
6. **More → Safety & scope**: check a scan of `example.com` and watch it get
   **blocked and logged**, while the practice lab is allowed.
7. **More → Benchmark**: run it and see the 7/7 scoreboard.
8. **More → Reports**: download the PDF for the run.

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

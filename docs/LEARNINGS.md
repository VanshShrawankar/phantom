# PHANTOM — Learnings

Plain-language notes on what got built and why, phase by phase. Written for a
learner (that's you!). Newest phase at the bottom.

---

## Phase 0 — Foundations + the Safety Engine

**Goal:** lay the skeleton and build the safety system *first*, before anything
that could touch a target.

### What we built

- **The repo skeleton.** A `backend/` (the Python brain), a `frontend/` (the UI),
  a `lab/` (the practice targets), `docs/`, and `tests/`. One `docker-compose.yml`
  at the top ties it all together.

- **The Scope & Safety Engine (M0)** — `backend/safety/`. This is the heart of
  Phase 0 and the most important part of the whole project. Think of it as a
  bouncer at a club door. Before PHANTOM does *anything*, it asks the bouncer:
  "Am I allowed to do this to that target?"
  - It sorts every action into one of three buckets:
    - **passive** (just looking up public info) — allowed against anyone,
    - **active** (scanning, attacking) — allowed **only** against the practice
      lab on the "allowlist",
    - **meta** (internal thinking, no target) — always fine.
  - If it doesn't recognize an action, it assumes the *worst* (active) — this is
    "default-deny", a core security idea: when unsure, say no.

- **The audit log** — `backend/safety/audit.py`. Every decision, yes or no, gets
  written to a file, one line at a time, and never erased. If anyone ever asks
  "what did PHANTOM do and why?", the answer is right there.

- **A FastAPI backend** — `backend/main.py`. A small web server exposing a health
  check, the scope-decision endpoint, a targets list, and the audit log. Visit
  `http://localhost:8000/docs` to click through it.

- **The database layer** — SQLAlchemy models for targets, audit events, and runs.
  SQLite locally (no setup), Postgres in Docker.

- **The practice lab** — `lab/docker-compose.yml` runs OWASP Juice Shop and DVWA,
  two apps built on purpose to be hacked for practice. They're bound to your
  computer only, so nothing leaks onto the network.

### Key ideas a learner should take away

- **Build the guardrails before the engine.** We wrote the thing that says "no"
  before we wrote anything that could do harm. That ordering is deliberate.
- **Fail safe, not fail open.** Unknown situations default to the *safe* answer.
- **Everything is logged.** Accountability is a feature, not an afterthought.
- **Classification drives permission.** *What* an action is decides *where* it's
  allowed to happen.

### Proof it works

`pytest` shows the engine refusing an active scan on `example.com` while allowing
one on the lab, and the HTTP API does the same live. Every call lands in the
audit log.

### What's next

**Phase 1:** passive OSINT recon on any domain (WHOIS, DNS, subdomains, tech
stack, SSL, etc.) plus the recon screen in the UI — all advisory, all passive.

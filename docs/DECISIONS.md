# PHANTOM — Decisions Log

When something was ambiguous, I picked the simplest working option and recorded
it here. Newest first.

## Phase 9

- **Screenshots not embedded in the repo.** The brief asks for a README "with
  screenshots", but this build environment has no browser automation to capture
  the live UI headlessly. Rather than ship fake or placeholder images, the
  README and `docs/DEMO.md` tell you exactly how to open each screen
  (`http://localhost:5173`) and what you'll see. The terminal demo
  (`scripts/demo.py`) provides a captured, reproducible end-to-end transcript as
  proof. Drop PNGs into a `docs/img/` folder and link them if you want them in
  the README.

## Phase 2

- **LLM client is swappable, with an offline fallback.** The brief wants a
  swappable `LLMClient` with Ollama + `qwen2.5:7b` and fallbacks. Ollama wasn't
  installed on this machine (a GUI app, no Homebrew, and a ~4.5 GB model pull).
  Rather than block the whole agent core on that, the `LLMClient`:
  (1) auto-detects a running Ollama and uses `LLM_MODEL`, then each
  `LLM_FALLBACKS` model, picking whichever is actually pulled; (2) if no Ollama
  is reachable, uses a deterministic offline reasoning engine so the agent loop
  and the live run view are fully reproducible with no downloads and no paid
  APIs. When you install Ollama and `ollama pull qwen2.5:7b`, PHANTOM uses it
  automatically — no code change. The offline engine only narrates; agent
  decisions come from the planner's own scope-aware logic, never from free text.

- **Agent decisions are planner-driven, not free-text-driven.** The LLM
  explains steps; it does not get to invent tool calls or targets. This keeps
  the scope guarantee intact regardless of what any model outputs.

- **WebSocket lives at `/ws/...`, REST at `/api/...`.** Two routers so the Vite
  dev proxy can upgrade the WebSocket (`/ws`) separately from REST (`/api`).

## Phase 0

- **Python 3.11 via `~/.local/bin/python3.11`.** The system Python is 3.9; the
  project needs 3.11+. A 3.11 interpreter was already installed, so the dev
  venv uses it. No new system install needed.

- **Lab isolation = loopback binding, not `internal: true`.** The brief wants
  lab targets "local, non-routable". Docker's `internal: true` networks block
  *all* egress but also break published-port access from the host browser (no
  NAT). To keep the targets reachable by your browser and the agent while not
  exposing them to the LAN/internet, published ports are bound to `127.0.0.1`
  only. This makes them local-only (not routable from other machines). Stricter
  outbound isolation can be layered on later if needed; noted as a trade-off.

- **SQLite for dev, Postgres for the docker stack.** SQLite needs zero setup for
  local development and tests; the full `docker compose up` uses Postgres via
  the same SQLAlchemy models. `DATABASE_URL` selects between them.

- **Unknown actions classified as ACTIVE.** The scope engine's `classify()`
  returns `ACTIVE` for any verb it doesn't recognize, so a new/unmapped tool is
  automatically held to allowlist-only rules (fail safe, not fail open).

- **Audit log is JSONL, append-only by discipline.** One JSON object per line:
  human-readable, greppable, and trivially parseable. The code only ever opens
  the file in append mode and exposes no delete/rewrite API. It is also mirrored
  into the DB for the UI.

- **Pinned dependency + image versions.** `requirements.txt` and the lab images
  (`juice-shop:v17.1.1`) are pinned so the build is reproducible for a learner
  following along, rather than drifting with `latest`.

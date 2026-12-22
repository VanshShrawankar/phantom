# PHANTOM — Decisions Log

When something was ambiguous, I picked the simplest working option and recorded
it here. Newest first.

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

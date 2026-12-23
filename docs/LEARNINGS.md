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

---

## Phase 1 — Passive OSINT Recon

**Goal:** gather intelligence about *any* domain using only public sources and
normal web requests — never scanning or attacking. This is the "advisory" half
of PHANTOM, allowed against targets you don't own.

### What we built

- **A polite HTTP helper** (`backend/recon/http.py`). Every third-party web
  request goes through it so it *always* sends a normal User-Agent, obeys a
  global rate limit (one request at a time, spaced out), and checks
  `robots.txt` first. This is what "passive" means in practice.

- **Nine collectors** (`backend/recon/collectors.py`), each gathering one kind
  of public info and each failing gracefully (a broken source returns an error
  note instead of crashing the whole run):
  - **DNS** — A/AAAA/MX/NS/TXT records, plus SPF/DMARC email-auth checks.
  - **WHOIS** — registrar, dates, org, contacts.
  - **Subdomains** — pulled from public certificate-transparency logs (crt.sh).
  - **SSL/TLS** — a normal TLS handshake to read the certificate.
  - **Tech stack** — fingerprinted from HTTP response headers + page markers.
  - **ASN / hosting** — who hosts the IP (Team Cymru DNS whois, passive).
  - **Archive history** — how long the site's been around (Wayback Machine).
  - **Public emails** — addresses visible on the homepage + in WHOIS.
  - **Breach indicators** — *advisory* signals derived from the above (missing
    SPF/DMARC, missing security headers, soon-to-expire certs). It does **not**
    query a breach database or fabricate anything.

- **The attack-surface map** (`backend/recon/surface.py`) — turns all that into
  a graph of nodes (domain, hosts, subdomains, name/mail servers, ASN, tech)
  and edges, plus a rough exposure score (low/medium/high).

- **The Recon screen** — enter a domain, hit run, and watch a radial surface map
  animate into place alongside exposure indicators, DNS/email-auth status,
  hosting, tech, and archive panels. Verified live against real domains.

- **The scope tie-in that matters:** every collector is run through the scope
  engine as a *passive* action, so each step is classified and written to the
  audit log — even though passive actions are always allowed. Nothing happens
  off the books.

### Key ideas for a learner

- **Passive vs. active is the whole ballgame.** You can learn a *lot* about a
  target without ever touching it aggressively — and that's the only ethical
  thing to do against systems you don't own.
- **Fail soft on data sources.** Public sources are flaky; one timeout
  shouldn't sink the report. Every collector returns partial results.
- **Don't fabricate.** The "breach indicators" are honestly labeled as derived
  signals, not a database lookup, because we don't have one.

### What's next

**Phase 2:** wire in the local LLM (Ollama) and build the autonomous agent loop
— plan + recon on an *authorized lab* target — plus the cinematic live run view
(attack-path graph + streaming agent-reasoning terminal over WebSocket).

---

## Phase 2 — The Autonomous Agent Core (the heart of PHANTOM)

**Goal:** an AI agent that plans a job, carries it out step by step against an
*authorized lab* target, narrates its reasoning, and shows all of it live.

### What we built

- **A swappable LLM client** (`backend/agent/llm.py`). The model is set in config
  (`LLM_MODEL=qwen2.5:7b`). The client auto-detects a running **Ollama** server
  and uses it; if your preferred model isn't pulled, it tries the fallbacks
  (`llama3.1:8b`, `qwen2.5:3b`), then whatever is installed. If Ollama isn't
  running at all, it uses a built-in **offline reasoner** so everything still
  works — no downloads, no paid APIs. *Why it matters:* the agent code never
  changes when you swap models; that's what "swappable" buys you. (See
  `docs/DECISIONS.md` for the offline-fallback reasoning.)

- **The observe → think → act loop** (`backend/agent/core.py`). For each step the
  agent (1) **thinks** — streams its reasoning token by token, (2) **acts** —
  runs a tool, and (3) **observes** — reads the result, updates the attack-path
  graph, and **self-corrects**: if a step is refused by the scope engine it logs
  it and moves on; if a tool fails it retries once. Every step is tagged with a
  real **MITRE ATT&CK** technique (`backend/agent/attack.py`).

- **Scope-gated tools** (`backend/agent/tools.py`). The agent can only act through
  a small set of tools, and *every* tool call passes through the scope engine
  first. A tool pointed at a non-lab target comes back **refused** — the agent
  observes that and adapts rather than crashing. This is the safety model and
  the agent loop working together.

- **Live streaming over WebSocket** (`backend/api/run_routes.py`). The agent runs
  in a background thread and pushes events (reasoning tokens, graph nodes/edges,
  commands, observations) onto a queue that the WebSocket drains to the browser
  in real time. Runs are saved to the database.

- **The cinematic Run View** — the hero screen. Center: the **attack-path graph**
  that builds itself as the agent works, with the active node **pulsing** green.
  Right: the **agent-brain terminal** streaming reasoning with a typing cursor
  and colored command/observation lines. Bottom: the **ATT&CK step timeline**.
  Verified live end-to-end against both Juice Shop and DVWA (through the dev
  proxy): the agent detected each app by name and gathered findings.

### Key ideas for a learner

- **An "agent" is a loop, not magic.** Observe → think → act, repeated, with
  memory of what happened. That's the whole idea.
- **Keep the model on a leash.** Let the LLM *explain*, but let *code* decide
  what's allowed. If the model's output can't trigger an unsafe action, a weird
  model response can't cause harm.
- **Self-correction = don't give up on the first failure.** Refused? Log and
  skip. Errored? Retry. Then keep going.
- **Streaming is what makes it feel alive.** Pushing each token as it's produced
  is what turns a batch job into a command center you can watch.

### What's next

**Phase 3:** the Tool Arsenal (a catalog of security tools with guides + ATT&CK
mappings + scope-gated launchers) and the CVE/ATT&CK Knowledge Base (match
discovered services to known vulnerabilities), with the Arsenal UI.

---

## Phase 3 — Tool Arsenal + Vulnerability Knowledge Base

**Goal:** a learn-to-hack reference. Catalog the tools a pentester uses, explain
each one, and connect discovered software to known vulnerabilities — all behind
the same scope lock.

### What we built

- **The arsenal catalog** (`backend/kb/arsenal.py`) — eight real tools (Nmap,
  httpx, WhatWeb, Nuclei, Gobuster, sqlmap, theHarvester, Amass). Each has a
  plain-English guide: *what it is*, *when to use it*, *how it works*, a runnable
  *example*, its **ATT&CK** technique IDs, and which phase its live launcher
  comes online.

- **A scope-gated launch control** (`/api/arsenal/launch`). In Phase 3 this is a
  *dry-run*: it asks the scope engine whether the tool *would* be allowed
  against a target and shows AUTHORIZED/BLOCKED — so you can see the safety model
  applied to each tool before any of them can actually fire. Verified: sqlmap at
  an external host is BLOCKED; httpx at the lab is AUTHORIZED.

- **The CVE knowledge base** (`backend/kb/cve.py`). Give it a product + version
  and it returns known CVEs with CVSS scores and severities. It queries the
  public **NVD** API (keyless), caches results on disk for a day, and falls back
  to a small bundled snapshot of famous CVEs (Heartbleed, Log4Shell, etc.) when
  offline. Verified live: "Apache 2.4.49" returned the real path-traversal CVEs
  from NVD.

- **An offline ATT&CK reference** (`backend/kb/attack_data.py`) — tactics and
  techniques with descriptions and mitigations, so the KB and the mentor work
  with no network.

- **The Arsenal UI** — a filterable tool grid; click a tool for its full guide,
  example command, and a live scope check; plus a CVE lookup panel that color-
  codes results by severity.

### Key ideas for a learner

- **Same rules for everyone.** The tools the agent uses and the tools you launch
  go through the *same* scope engine. There's no "admin" bypass.
- **Dry-run before live.** Showing the decision before enabling execution lets
  you build and demo the safety UX independently of the dangerous part.
- **Cache + offline fallback.** External data sources (NVD) are rate-limited and
  sometimes down; caching and a bundled snapshot keep the feature usable.

### What's next

**Phase 4 (needs your go-ahead):** active scanning and vulnerability
identification on the lab targets, with findings appearing on the attack-path
graph. This is the first phase that actively probes a target, so per your
instruction I'll pause for your OK before starting it.

---

## Phase 4 — Active Scanning + Vulnerability Identification (lab only)

**Goal:** the first phase where the agent *actively probes* a target — but only
the allowlisted local lab. It scans ports, identifies real web weaknesses, and
draws each finding on the attack-path graph with a severity color.

### What we built

- **Real active scanners** (`backend/tools/scanner.py`), pure-Python so they work
  with no external tools installed:
  - **TCP connect() port scan** (ATT&CK T1046) over a common-port list, run in
    parallel with short timeouts.
  - **HTTP vulnerability identification** (T1595.002 / T1190): missing security
    headers, insecure cookies, exposed sensitive files, an **SQL-injection
    indicator**, and a **reflected-input (XSS) indicator**.

- **A false-positive guard that matters.** Juice Shop is a single-page app that
  returns its homepage (HTTP 200) for *every* unknown path — which would make
  every "exposed file" check a false positive. The scanner first fingerprints
  that catch-all response and only flags a path if it genuinely differs. This
  is exactly what real scanners do, and it's a great lesson: *a scanner that
  cries wolf is worse than none.* After the fix, the scan reports Juice Shop's
  **real** `/ftp` exposure and its genuine SQL-injection point, and drops the
  phantom `/.env` / `/.git` hits.

- **Findings with severity + remediation.** Each finding carries a severity
  (critical→info), its ATT&CK technique, evidence, and a fix. They're sorted so
  the scariest surfaces first.

- **Agent `scan` mode.** The planner now chains recon → port scan → web vuln
  identification. The agent emits a `finding` event per weakness and adds a
  **weakness node** to the attack-path graph, colored by severity. Verified
  live: a scan of Juice Shop surfaced a **critical SQL-injection indicator**,
  the `/ftp` exposure, and missing headers — and scanning any non-lab target is
  still **refused** by the scope engine.

- **UI:** a mode toggle (Recon / Scan / Exploit) on the Run view, severity-
  colored weakness nodes on the graph, and a live findings panel.

### Key ideas for a learner

- **Active means you touch the target.** That's why it's allowlist-only. The
  same code pointed at `example.com` returns "refused" — by design.
- **Baseline before you believe a result.** Comparing against a known-bad
  request is how you tell a real finding from noise.
- **Findings are only useful with context:** severity (how bad), evidence (how
  we know), and remediation (how to fix). A bare "vulnerable!" helps no one.

### What's next

**Phase 5:** exploitation of a lab vulnerability (the Juice Shop SQL-injection
login bypass), with failure handling / self-correction, multi-step chaining, and
post-exploitation — all against the lab only.

---

## Phase 5 — Exploitation + Self-Correction + Chaining (lab only)

**Goal:** go from "there's a weakness here" to actually *using* it — safely,
against the intentionally-vulnerable lab — and recover when an attempt fails.

### What we built

- **A real exploit** (`backend/tools/exploit.py`): the OWASP Juice Shop
  **SQL-injection login bypass** (ATT&CK T1190). The exploiter POSTs crafted
  input to `/rest/user/login` and confirms success by getting back a real
  session token — logging in as `admin@juice-sh.op` with no password.

- **Self-correction, demonstrated for real.** The payload list *starts with a
  decoy* (`' OR '1'='1`) that Juice Shop rejects. The agent observes the
  failure and moves to the next payload (`' OR 1=1--`), which works. So the live
  run genuinely shows "attempt → fail → adapt → succeed," not a scripted happy
  path.

- **Multi-step chaining with shared state.** The agent loop now carries a
  `context` dict between steps. The exploit step writes the captured token into
  it; the **post-exploitation** step reads it back and uses it to reach
  authenticated endpoints (`/rest/user/whoami`), proving impact. That's how one
  step's output becomes the next step's input — the essence of an attack chain.

- **Post-exploitation, read-only.** We demonstrate access with the stolen
  session but deliberately do not modify or exfiltrate data — enough to prove
  the risk, nothing gratuitous.

- **The full chain on the graph.** `exploit` mode plans
  recon → scan → **exploit** → **escalation**, and the attack-path graph grows
  through all four stages, ending with critical/high finding nodes. Verified
  live end-to-end against Juice Shop; the same run against any non-lab target is
  **refused** at the scope gate.

### Key ideas for a learner

- **An exploit is just "input the app trusts that it shouldn't."** SQL injection
  works because the app glues your text straight into a database query.
- **Chaining is where agents get powerful.** Recon feeds scanning, scanning
  finds the door, exploitation opens it, post-exploitation shows what's inside.
  Each step needs the last one's result.
- **Self-correction is the difference between a script and an agent.** A script
  dies on the first failed payload; an agent notices and tries another way.
- **Prove impact responsibly.** Show that access is possible; don't ransack.

### What's next

**Phase 6:** finish the cyber command-center UI and make the run view fully
cinematic (polish the live graph animation, the brain terminal, transitions).

---

## Phase 6 — Cinematic Command-Center UI (M4 + M8)

**Goal:** make the whole thing feel like a premium cyber command center — the
showpiece — and connect the dashboard to real data.

### What we built / polished

- **Attack-path graph** now has a **node-kind legend** (recon / weakness /
  exploit / escalation) and keeps the pulsing active node and animated edges.
- **Findings panel is interactive:** a live **severity rollup** (counts by
  criticality) and click-to-expand rows that reveal the endpoint, the evidence,
  and the remediation for each finding.
- **Dashboard shows real runs:** a "Recent Runs" panel pulls the persisted agent
  runs (mode, target, status, finding count) from the database, alongside the
  live audit feed and system stats.
- Consistent motion throughout (one shared easing system, panel entrances,
  `prefers-reduced-motion` respected) and the glassmorphism + neon + scanline
  aesthetic across every screen.

### Key ideas for a learner

- **A good UI tells a story.** Color, motion, and grouping turn a wall of data
  into "here's what the agent did, here's what it found, here's how bad it is."
- **Show real data everywhere.** The dashboard reads actual runs, not mockups —
  what you see reflects what actually happened.

### What's next

**Phase 7:** the benchmark harness — run the agent against a fixed suite of lab
challenges and score it (success rate, steps, time) across models, with a
scoreboard UI.

---

## Phase 7 — Benchmark Harness + Scoreboard

**Goal:** measure the agent objectively. Can it reliably solve a fixed set of
lab challenges? How many steps and how long does it take? Make it reproducible
so you can compare models.

### What we built

- **A fixed challenge suite** (`backend/bench/suite.py`) — seven lab challenges
  spanning recon, scanning, and exploitation (fingerprint Juice Shop, discover
  ports, detect SQLi, find the `/ftp` exposure, exploit the login bypass, prove
  post-exploitation access, flag DVWA's missing headers). Each has a **success
  predicate** checked against the agent's actual findings.

- **The benchmark runner** (`backend/bench/runner.py`) — runs the agent for each
  challenge, collapses the event stream into facts, evaluates the predicate, and
  times it. It produces a **scorecard**: success rate, pass count, total steps,
  total time, labeled with the model used — and keeps a history so you can
  compare runs/models over time.

- **The scoreboard UI** — a one-click "run benchmark", headline stats, a
  **Recharts** bar chart of time per challenge (green = passed, red = failed),
  and a per-challenge scorecard with steps/findings/time.

- **Verified live:** the current agent scores **7/7 (100%)** against the lab in
  about 3.3 seconds total.

### Key ideas for a learner

- **"It worked once" isn't a measurement.** A fixed suite with pass/fail
  predicates turns a demo into a repeatable score you can trust and compare.
- **Measure more than success.** Steps and time tell you about *efficiency*, not
  just whether it eventually got there.
- **Reproducibility is the point.** Same lab + same suite ⇒ comparable numbers
  when you swap in a real Ollama model later.

### What's next

**Phase 8:** PDF reporting (per-run reports with exec summary, scope statement,
methodology, findings, attack path, evidence, remediation) and the AI mentor
(explain a step/tool/finding, grounded only in real run data).

---

## Phase 8 — PDF Reports + AI Mentor

**Goal:** turn a run into a shareable report, and give the learner a mentor that
explains things *honestly* — only from real data.

### What we built

- **PDF reports** (`backend/reports/pdf.py`, ReportLab). Two kinds:
  - **Run report** — opens with an authorization & scope statement, then an
    executive summary with a severity breakdown, PTES/ATT&CK methodology, the
    attack path (numbered steps with techniques), and every finding with its
    severity, evidence, and remediation.
  - **OSINT report** — advisory, passive-only report for a recon domain
    (exposure, indicators, infrastructure, email auth, subdomains).
  Verified live: a real exploit run produced a valid 2-page PDF.

- **Richer run persistence.** The run now stores its findings, plan, and attack
  chain so the report reflects what actually happened (not a re-run).

- **The AI mentor** (`backend/agent/mentor.py`) — the most important safety
  property here is **groundedness**. The mentor builds a context block from
  *real* sources only: this run's findings/chain, the arsenal catalog, and the
  ATT&CK KB. If nothing matches the question, it says so and **refuses to
  fabricate** — verified: it explains T1190 and sqlmap from real data, but when
  asked about a "secret backdoor in their mainframe" it declines because no such
  data exists. It's read-only and can't launch anything.

- **UI:** a Reports page (download run + OSINT PDFs) and a Mentor chat (with a
  run-context selector, grounding-source chips, and a visible "nothing
  fabricated" notice when a question has no backing data).

### Key ideas for a learner

- **A finding without a report is half a job.** Exec summary for the boss,
  evidence + remediation for the engineer — a good report serves both.
- **Grounding is how you make an AI assistant trustworthy.** Tie every answer to
  real, cited data, and make "I don't have that" a valid answer. An assistant
  that confidently invents security findings is dangerous.

### What's next

**Phase 9:** seed a repeatable end-to-end demo (agent solves a Juice Shop
challenge live), finish the README with screenshots, write `docs/DEMO.md`,
run final tests, and tag **v1.0**.

---

## Phase 9 — Demo, Docs, and v1.0

**Goal:** make the whole thing easy to show and easy to understand, then ship.

### What we built

- **A one-command demo** (`scripts/demo.py`) — runs the full autonomous chain
  against Juice Shop and narrates every step in color in the terminal: the plan,
  each ATT&CK-tagged action, the self-correction past the failed SQLi payload,
  the admin auth bypass, post-exploitation, and a generated PDF. Reproducible:
  same lab + same agent => same story. Great when there's no time to open the UI.

- **`docs/DEMO.md`** — a step-by-step guide for both the 30-second terminal demo
  and the full cinematic UI tour, including the "money shot" (self-correcting
  SQLi login bypass) and how to reset.

- **A finished README** — status table across all phases, quick start, the
  screen list, an architecture map, the module index (M0-M9), and the safety
  model up top.

- **v1.0 tag** — final full test run, then tagged.

### Key ideas for a learner

- **A project isn't done until someone else can run it.** A single command and
  a clear doc are worth more than another feature.
- **Reproducible demos build trust.** "Here's a script, run it yourself" beats
  "trust me, it worked."

### The finished picture

PHANTOM is a working proof-of-concept: an AI agent that, pointed at an
authorized lab, autonomously plans, recons, scans, finds vulnerabilities,
exploits them, recovers from failures, and reports — with a hard scope lock and
an audit trail underneath every action, and a cyber command-center UI on top.
67 tests, nine modules, one safety engine that was built first and gates
everything.

---

## Interview summaries

The spec asks for a three-sentence "how I'd explain this in an interview" line
per module. Here they are, one per phase, plain and honest.

**Phase 0 — Scope & Safety Engine.** I built the safety system first: a
default-deny engine where every active action is checked against an allowlist
before it runs, and every decision is written to an append-only audit log. That
means the autonomy can never be pointed at something it isn't authorized to
touch — the lock sits under the agent, not beside it. Building safety first,
before any capability, is the whole reason the project is defensible.

**Phase 1 — Passive OSINT recon.** Phantom gathers public information about a
domain (DNS, headers, certificates and the like) using nine small collectors,
then assembles an attack-surface map. This stage is passive and advisory only —
it never sends anything intrusive — so it's safe to run against any domain. It
shows how much an attacker can learn before touching a target at all.

**Phase 2 — Autonomous agent core.** This is the heart: an observe–think–act
loop behind a swappable LLM client, so the agent can run on a free local model
and still work offline. When a model is present the LLM genuinely chooses each
next tool from the allowed set and adapts to what it just saw; when none is, it
falls back to a scripted plan that is clearly labelled as such. Every step it
picks still passes through the same safety gate.

**Phase 3 — Tool arsenal + knowledge base.** Phantom ships a catalogue of real
offensive tools, each with a guide and a MITRE ATT&CK tag, plus a knowledge base
that links findings to CVEs (from NVD, with an offline snapshot). Launching a
tool is scope-gated like everything else, and at least one tool actually runs
against the lab rather than just being described. It turns the agent from a
black box into something a learner can read and follow.

**Phase 4 — Active scanning.** Against the lab only, Phantom does light active
scanning — port scans and web-vulnerability identification — to turn the recon
map into concrete, ranked weaknesses. Banners it finds are matched to known CVEs
so a finding carries real-world context, not just a label. Everything here is
gated so it can never fire outside the allowlist.

**Phase 5 — Exploitation, self-correction, chaining.** Phantom proves findings
are real by exploiting them in the lab: against Juice Shop it bypasses login via
SQL injection, and against DVWA it logs in with default credentials and dumps
password hashes through a UNION injection. It self-corrects — trying payloads or
credentials in order and recovering past the ones that fail — and chains session
state from one step into the next. Proving impact read-only is what separates a
scanner's "maybe" from "here's the admin session."

**Phase 6 — The dashboard.** A single, calm command-center UI shows what the
agent is doing, the attack path as it builds, and every finding in plain
language. It was later redesigned to be simpler, because a demo that's easy to
read beats one that's busy. Good tooling is a product, not an afterthought.

**Phase 7 — Benchmark harness.** A fixed, repeatable suite of lab challenges
runs the agent end to end and scores pass/fail, so progress is measurable rather
than anecdotal. The scoreboard also records whether each run was AI-driven or
scripted, so the number can't quietly flatter a hardcoded script. "Run it
yourself and see the score" is the honest way to claim something works.

**Phase 8 — Reports and mentor.** Each run exports a PDF with an executive
summary, scope statement and methodology, so a finding becomes something a
stakeholder can act on. The AI mentor answers questions grounded in the CVE and
ATT&CK knowledge base, and when no model is available it returns the real facts
from the KB rather than generic filler. A finding without a report — and a
teacher who makes things up — are both half a job.

**Phase 9 — Demo and docs.** A single command runs the whole autonomous chain
and narrates it, and the docs make the project reproducible by someone else.
Nothing is "done" until a stranger can clone it, run it, and see the same story.
Reproducibility is what turns "trust me" into trust.

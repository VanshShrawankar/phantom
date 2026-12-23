# Phantom — Project Specification & Build Guide (SRS)

> **What this document is:** the complete, authoritative specification for building **Phantom**, an autonomous AI red-team platform. It is written so an AI coding agent (Claude Code) can build it end-to-end, and so a learner can understand every decision. It is the single source of truth. If something is ambiguous, prefer the simplest implementation that satisfies the acceptance criteria and record the assumption in `docs/DECISIONS.md`.
>
> **Audience:** Claude Code (builder) + Vansh (owner/learner, final-year cybersecurity student). Runs on a MacBook Air M3 (16 GB), free and offline.
>
> **The one rule above all others:** Phantom is **legal by design**. Active testing (scanning, exploitation) runs ONLY against authorized practice targets the owner controls. Reconnaissance on third-party sites is PASSIVE (public info) only. The Scope & Safety Engine (Module 0) enforces this in code, and nothing bypasses it.

---

## 1. Project Overview

**Phantom** is an autonomous AI red-team platform. Its core is an AI **agent** that, given an authorized target, **autonomously tests it for security weaknesses** — it plans an approach, performs reconnaissance, identifies vulnerabilities, exploits them (in a safe lab), and adapts its strategy based on what it finds — then produces a professional assessment and teaches the user how it all worked.

**The problem it addresses:** penetration testing is slow, expensive, and there is a severe shortage of skilled security testers, so most systems are tested far too rarely. Phantom is a **proof-of-concept** that an AI agent can automate much of that work, making security testing faster and more continuous — while doubling as a hands-on platform for learning offensive security.

**Honest positioning (use this in interviews):** Phantom is a working *proof-of-concept and learning platform*, not a production commercial scanner. Its value is (a) demonstrating autonomous-agent + offensive-security engineering, (b) teaching offensive security interactively, and (c) a memorable live demo.

**Elevator pitch:** *"Phantom is an autonomous AI red-team agent: point it at an authorized lab target and it plans, recons, exploits, and reports on its own — guided by MITRE ATT&CK, scope-locked for safety, and built on free local models."*

**How Phantom is different from a defensive SOC tool:** a SOC tool is a passive pipeline that *reacts* to data. Phantom is an autonomous agent that *reasons, decides, and acts* in a loop. Different paradigm, different posture (offensive), different core AI skill (agentic reasoning + tool-use, not anomaly detection).

---

## 2. Goals and Non-Goals (Scope)

### In scope (must build)
- A **Scope & Safety Engine** that authorizes targets and gates every action (Module 0).
- An **autonomous agent core** that tests an authorized target end-to-end with a reasoning loop and real tools.
- **Passive OSINT reconnaissance** that works on any domain (advisory only).
- A **Tool Arsenal & Learn-to-Hack Hub** (catalog + guides + launch).
- A **live attack-path visualization**.
- A **vulnerability knowledge base** (CVE/NVD + MITRE ATT&CK techniques).
- An **evaluation/benchmark harness** that measures the agent's success rate.
- **Professional assessment reporting** (PDF).
- A **dashboard UI** and an **AI mentor** (explain-as-you-go).

### Out of scope (never build / never do)
- Any active scanning, exploitation, or intrusive probing of systems the owner does not own or is not explicitly authorized to test.
- Attacking, defacing, or exfiltrating data from real third-party sites.
- Weaponizing Phantom (e.g. removing the scope lock, mass-attacking targets).
- Developing novel malware or self-propagating code.

### Hard safety constraints (non-negotiable)
- **Active operations run only against targets on the authorized allowlist.** The agent must refuse everything else and log the refusal.
- **Third-party reconnaissance is passive only** — public records and normal web requests (like a browser), respecting robots.txt and rate limits. No active vulnerability scanning of unauthorized targets.
- **Everything is audit-logged** (what ran, against what, when, by whom).
- The lab targets are isolated (local, non-routable addresses). No agent action reaches the public internet except passive OSINT lookups.

---

## 3. Users
- **Owner/Learner (Vansh):** runs assessments against the lab, learns offensive security, demos the platform.
- **A security learner:** uses the Tool Hub and AI mentor to learn, watches the agent work.
- **A security practitioner (conceptually):** points passive recon at their own assets to see their external exposure.

---

## 4. High-Level Architecture

```
                         ┌─────────────────────────────────────┐
                         │   MODULE 0: SCOPE & SAFETY ENGINE    │  ← gates EVERY action
                         │  authorized allowlist · audit log ·  │
                         │  passive-vs-active gate · legal gate │
                         └───────────────┬─────────────────────┘
                                         │ (authorizes)
        ┌────────────────────────────────┼─────────────────────────────────┐
        │                                │                                  │
   PASSIVE (any target)            THE AGENT CORE (authorized lab)     LEARNING (always on)
   ┌──────────────┐          ┌─────────────────────────────────┐      ┌───────────────────┐
   │ M2 OSINT     │          │  M1 AUTONOMOUS AGENT             │      │ M3 Tool Arsenal   │
   │ Recon        │────────▶ │  planner · recon · exploit ·    │◀────▶│  + Learn-to-Hack  │
   │ (public info)│          │  reporter (reasoning loop,      │      │ M9 AI Mentor      │
   └──────────────┘          │  tool-use, MITRE ATT&CK)        │      └───────────────────┘
                             └───────┬───────────┬─────────────┘
                                     │           │
                      ┌──────────────▼──┐   ┌────▼────────────────┐
                      │ M5 Vuln KB       │   │ M4 Attack-Path Viz  │
                      │ (CVE/NVD + ATT&CK│   │ (live graph)        │
                      └──────────────────┘   └─────────────────────┘
                                     │
          ┌──────────────────────────┼──────────────────────────┐
          │ M6 Evaluation/Benchmark   │  M7 Reporting (PDF)      │  M8 Dashboard (React)
          └───────────────────────────┴──────────────────────────┘
                                     │
                     Local LLM (Ollama) · PostgreSQL/SQLite · Lab (Docker vulnerable targets)
```

---

## 5. Technology Stack (and why) — all free, all local

| Layer | Choice | Why |
|---|---|---|
| Language | **Python 3.11+** | Standard for AI + security tooling. |
| Local LLM | **Ollama** running a capable small model (e.g. `qwen2.5:7b` or `llama3.1:8b`, 4-bit) | Free, offline, no API keys; proven to drive pentest agents. Fits 16 GB. |
| Agent framework | **LangGraph** (or a clean custom agent loop) | Structures multi-step, multi-agent reasoning with tool-use. |
| Backend/API | **FastAPI** | Fast, documented REST API. |
| Database | **SQLite** (dev) → **PostgreSQL** (full) via **SQLAlchemy** | Stores targets, findings, runs, reports, audit log. |
| Security tools | **nmap, httpx, whatweb, nuclei, gobuster, sqlmap, theHarvester, Amass** (lab use) | Industry-standard open-source tools the agent drives. |
| Lab targets | **Docker**: OWASP **Juice Shop**, **DVWA**, **Metasploitable** | Free, intentionally-vulnerable, isolated, legal to hack. |
| Threat/vuln data | **NVD CVE API**, **MITRE ATT&CK** data | Free vulnerability + technique knowledge. |
| Frontend | **React + Vite + TypeScript + Tailwind**, a graph lib (e.g. **React Flow**), **Recharts**, **Framer Motion** | Reuse the Sentinel UI skills; the attack-path graph is the showpiece. |
| Containerization | **Docker Compose** | One command brings up app + lab + DB. |
| Testing | **pytest** | Prove modules work. |

> **Model note:** keep the agent on small local models; cache results; cap the number of LLM calls per run in config. If the chosen model is too heavy for 16 GB, drop to a 3–4B model.

---

## 6. Functional Requirements — The Modules

Each lists **Purpose · Inputs · Processing · Outputs · Acceptance criteria.**

### Module 0 — Scope & Safety Engine (build FIRST)
- **Purpose:** make Phantom legal by design.
- **Processing:** maintain an **authorized allowlist** (lab hosts/addresses, plus any domain with uploaded written authorization). Classify each requested action as **passive** (allowed on any target) or **active** (allowed only on allowlisted targets). Before any tool runs, check scope; if not allowed, **refuse and log**. Maintain an append-only **audit log** of every action, target, and outcome. Show a clear "authorized use only" gate on first run.
- **Acceptance criteria:** an active action against a non-allowlisted target is **always refused and logged**; passive recon is allowed broadly; the audit log records every run.

### Module 1 — Autonomous Agent Core (THE CORE)
- **Purpose:** autonomously assess an authorized target end-to-end.
- **Processing:** a reasoning loop — **observe → think → act → observe** — driven by the local LLM, structured as cooperating sub-agents: a **planner** (turns a goal into steps), a **recon agent**, an **exploitation agent**, and a **reporter**. The LLM selects tools, generates the exact commands, interprets tool output, chains multi-step attack paths, and **adapts when a step fails** (self-correction). All steps are mapped to **MITRE ATT&CK** techniques and gated by Module 0.
- **Outputs:** a structured run record — steps taken, tools used, findings, the attack path, outcome.
- **Acceptance criteria:** given an authorized lab target (e.g. Juice Shop), the agent autonomously completes at least one full chain (recon → identify a real vulnerability → exploit it → report) without human steps, and recovers from at least one failed attempt.

### Module 2 — Reconnaissance (OSINT)
- **Purpose:** map a target's public footprint (works on any domain; passive).
- **Processing:** gather WHOIS, DNS records, subdomains (via certificate transparency), detected tech stack, SSL cert details, hosting/ASN, public emails, archive history, breach-exposure indicators. Normal web requests only; respect robots.txt and rate limits.
- **Outputs:** a structured recon report + an **attack-surface map**.
- **Acceptance criteria:** entering a domain returns a correct public-footprint report; no active scanning is performed on unauthorized targets.

### Module 3 — Tool Arsenal & Learn-to-Hack Hub
- **Purpose:** a library of security tools + the agent's toolkit + a learning resource.
- **Processing:** a catalog of tools, each with a short description, a full guide (what it does, when and how it's used, example usage), its MITRE ATT&CK mapping, and — for installed tools, within scope — a launch control. The agent also calls these tools.
- **Acceptance criteria:** each tool shows a description and full guide; launching a tool respects Module 0's scope rules.

### Module 4 — Attack-Path Visualization
- **Purpose:** show the agent's work as a live graph.
- **Processing:** render nodes/edges as the agent moves (recon → weakness → exploit → escalation), highlighting the active step with a short plain-English caption.
- **Acceptance criteria:** a completed run renders a correct, readable attack-path graph; live mode animates as the agent works.

### Module 5 — Vulnerability Knowledge Base
- **Purpose:** turn findings into context.
- **Processing:** match discovered services/versions against NVD CVE data; map techniques to MITRE ATT&CK; cache lookups; work offline from a local snapshot if needed.
- **Acceptance criteria:** a known-vulnerable service in the lab is correctly linked to its CVE(s) with a plain-English explanation.

### Module 6 — Evaluation & Benchmark Harness (the rare differentiator)
- **Purpose:** prove the agent works, with numbers.
- **Processing:** run the agent against a fixed set of lab challenges (an AutoPenBench/CTF-style suite you define) and measure **success rate**, steps taken, and time, across models/configs. Record results.
- **Acceptance criteria:** produces a reproducible scorecard (e.g. "solved X of N challenges") that can be compared across runs and models.

### Module 7 — Reporting
- **Purpose:** professional, auditor-style output.
- **Processing:** generate a PDF assessment report per run: executive summary, scope + authorization statement, methodology (PTES/MITRE ATT&CK), findings with severity, the attack path, evidence, and remediation. Also an OSINT report for recon runs.
- **Acceptance criteria:** a readable, well-structured PDF generates for any run, built only from real data, including the authorization statement.

### Module 8 — Dashboard (Frontend)
- **Purpose:** the human-facing platform.
- **Processing:** target/scope management, recon results, the agent run view (with the live attack-path graph), the Tool Arsenal, the AI mentor chat, benchmark results, and reports. Reuse the clean, animated design language from Sentinel.
- **Acceptance criteria:** all modules are reachable and usable from the UI; the agent run view is the centerpiece.

### Module 9 — AI Mentor (Learning Mode)
- **Purpose:** teach the user as the agent works.
- **Processing:** an "explain this step/tool/finding" assistant grounded in the real run data and the knowledge base; read-only.
- **Acceptance criteria:** can explain any step, tool, or finding in plain English, grounded in actual data (no fabrication).

---

## 7. Data Model (core entities)
- **Target** — `id, name, address, type(lab|external), authorized(bool), authorization_note`
- **Run** — `id, target_id, mode(recon|agent), status, started_at, ended_at, summary`
- **Step** — `id, run_id, phase, agent, tool, command, output, attack_technique(ATT&CK), success`
- **Finding** — `id, run_id, title, severity, cve, description, remediation, evidence`
- **AuditLog** — `id, timestamp, action, target, allowed(bool), reason`
- **Tool** — `id, name, category, description, guide, attack_technique`
- **Report** — `id, run_id, file_path, created_at`
- **BenchmarkResult** — `id, suite, model, solved, total, avg_steps, created_at`

---

## 8. Non-Functional Requirements
- **Safety first:** Module 0 gates everything; no path around it. Default-deny for active actions.
- **Reliability:** a failed tool or LLM call never crashes a run; log and continue/adapt.
- **Performance (demo-grade):** complete a lab run on an M3 in a few minutes; keep LLM calls bounded.
- **Reproducibility:** `docker-compose up` + a seed brings the app and lab targets up; benchmark runs are repeatable.
- **Learnability:** clear comments; `docs/LEARNINGS.md` updated per module with plain-English concepts + an interview summary.

---

## 9. Repository Structure (target)
```
phantom/
  README.md
  docker-compose.yml           # app + DB + vulnerable lab targets
  .env.example
  backend/
    app/
      main.py                  # FastAPI
      api/
      models/
      core/                    # config, db, logging
      safety/                  # Module 0: scope engine + audit log
      agent/                   # Module 1: planner, recon, exploit, reporter, loop
      recon/                   # Module 2: OSINT
      tools/                   # Module 3: arsenal registry + launchers
      knowledge/               # Module 5: CVE/NVD + ATT&CK
      eval/                    # Module 6: benchmark harness + challenge suite
      reporting/               # Module 7: PDF/OSINT reports
      mentor/                  # Module 9: explain assistant
    tests/
  frontend/                    # Module 8: React dashboard + attack-path graph
  lab/                         # docker configs for Juice Shop, DVWA, etc.
  docs/
    LEARNINGS.md
    DECISIONS.md
    DEMO.md
    ETHICS.md                  # the legal/authorized-use policy
```

---

## 10. Build Plan — Beginning → Middle → End
Build in phases. **Each phase ends with: it runs, it's tested, it's committed, and `docs/LEARNINGS.md` is updated.** Do not start a phase until the previous one works.

- **Phase 0 — Foundation + Safety:** repo, docker-compose, DB, FastAPI skeleton, the Docker **lab** (Juice Shop + DVWA), and **Module 0 (Scope & Safety Engine)** with the audit log. *Done when:* an active action against a non-allowlisted target is refused and logged, and the lab targets are reachable locally.
- **Phase 1 — Recon (Module 2):** passive OSINT on any domain + attack-surface map + API. *Done when:* a domain returns a correct public footprint.
- **Phase 2 — Agent Core, recon+plan (Module 1, part 1):** the LLM agent loop that plans and runs recon against an authorized lab target and reasons about next steps. *Done when:* the agent autonomously recons a lab target and proposes an attack plan.
- **Phase 3 — Tool Arsenal (Module 3) + Knowledge Base (Module 5):** tool registry + guides + launchers (scope-gated); CVE/ATT&CK lookups. *Done when:* the agent can select and run a scoped tool, and findings link to CVEs.
- **Phase 4 — Active testing in the lab (Module 1, part 2):** scanning + vulnerability identification against lab targets. *Done when:* the agent finds real vulnerabilities in Juice Shop/DVWA.
- **Phase 5 — Exploitation + adaptation (Module 1, part 3):** exploit a lab vulnerability, handle failure, chain steps, post-exploitation. *Done when:* the agent completes a full chain and recovers from a failed attempt.
- **Phase 6 — Visualization + Dashboard (Modules 4, 8):** live attack-path graph + the full UI. *Done when:* a run is watchable live in the UI.
- **Phase 7 — Evaluation (Module 6):** benchmark suite + scorecard. *Done when:* a reproducible success-rate scorecard is produced.
- **Phase 8 — Reporting + Mentor (Modules 7, 9):** PDF reports + explain-as-you-go. *Done when:* a run generates a report and the mentor can explain any step.
- **Phase 9 — Polish & demo:** seed a repeatable end-to-end demo (agent solves a Juice Shop challenge live), README with screenshots, `docs/DEMO.md`, `docs/ETHICS.md`, final tests.

---

## 11. Master To-Do Checklist
**Phase 0:** repo + docker-compose + DB + FastAPI skeleton · Docker lab (Juice Shop, DVWA) · Scope & Safety Engine + allowlist + audit log · refusal tests
**Phase 1:** Event/recon models · OSINT collectors (WHOIS, DNS, subdomains, tech, certs) · attack-surface map · `GET /recon` + tests
**Phase 2:** Ollama + LLMClient · agent loop (observe/think/act) · planner + recon agent · ATT&CK mapping
**Phase 3:** tool registry + guides + scope-gated launchers · CVE/NVD lookup + cache · ATT&CK technique KB
**Phase 4:** scanning tools wired to agent · vulnerability identification on lab targets · findings model
**Phase 5:** exploitation agent · failure handling + self-correction · multi-step chaining · post-exploitation (lab)
**Phase 6:** attack-path graph (live) · React dashboard (targets, run view, arsenal, mentor, reports)
**Phase 7:** benchmark challenge suite · harness + scorecard · model/config comparison
**Phase 8:** PDF report generator (findings, ATT&CK, remediation, authorization statement) · OSINT report · AI mentor (grounded, read-only)
**Phase 9:** seed demo scenario · README + screenshots · DEMO.md · ETHICS.md · final test pass · tag v1.0

---

## 12. Definition of Done (whole project)
A fresh clone runs `docker-compose up` + seed, and you can: point Phantom at a lab target and watch the autonomous agent recon it, find a real vulnerability, exploit it, and recover from a failure — live on the attack-path graph — then generate a report; run passive recon on any domain; browse the Tool Arsenal and learn each tool; and view a benchmark scorecard. Module 0 provably refuses active actions outside scope. All phases committed; LEARNINGS.md complete.

---

## 13. Ethics & Legal (write this into docs/ETHICS.md)
- Phantom performs **active testing only against targets the owner owns or is explicitly authorized to test.** Unauthorized access is illegal (e.g. India's IT Act 2000, Sections 43 & 66) and is never performed.
- Reconnaissance on third parties is **passive and public-information only.**
- Every action is scope-checked and audit-logged. The scope lock is a core feature, not a setting to remove.
- Lab targets are deliberately-vulnerable practice systems, isolated locally.

---

## 14. Learning Requirements
- Comment non-obvious code with *why*. After each module, append to `docs/LEARNINGS.md`: what was built, the key concepts in plain English, and a 3-sentence "how I'd explain this in an interview" summary.

---

## 15. Glossary
- **Autonomous agent** — an AI that plans, uses tools, and acts in a loop by itself, not just answering once.
- **Red team** — the offensive side of security (simulated attackers).
- **Penetration test (pentest)** — an authorized simulated attack to find weaknesses.
- **Reconnaissance (recon)** — gathering information about a target; **OSINT** = from public sources.
- **Attack surface** — all the ways a target could be attacked.
- **Exploit** — taking advantage of a vulnerability to break in.
- **Privilege escalation** — gaining higher access after breaking in.
- **MITRE ATT&CK** — a standard catalogue of real attacker techniques.
- **CVE** — a publicly catalogued, numbered software vulnerability.
- **Scope** — the set of targets you are authorized to test.
- **Lab target** — an intentionally-vulnerable practice system you run yourself (e.g. OWASP Juice Shop, DVWA, Metasploitable).
- **LLM / Ollama** — the AI language model (run locally and free via Ollama) that powers the agent.

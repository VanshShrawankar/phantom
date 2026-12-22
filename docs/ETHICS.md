# PHANTOM — Ethics & Authorized Use

PHANTOM is a **proof-of-concept** that an autonomous AI agent can make security
testing faster and more continuous. It is built for learning and for authorized
testing only. Read this before using it.

## The one rule

**Only test systems you own or have explicit, written permission to test.**

Unauthorized scanning or exploitation of computer systems is illegal in most
jurisdictions (e.g. the U.S. Computer Fraud and Abuse Act, the U.K. Computer
Misuse Act, and equivalents elsewhere) and is unethical regardless of intent.

## How PHANTOM enforces this

PHANTOM does not rely on good intentions — it is built so the safe path is the
only path:

1. **Scope & Safety Engine first (Module M0).** It was the first thing built and
   it gates every action. There is intentionally no code path that disables it.
2. **Default-deny.** Any action not explicitly recognized is treated as the most
   dangerous class (active) and held to the strictest rules.
3. **Active actions are allowlist-only.** Scanning, fuzzing, and exploitation run
   *only* against hosts on the authorized allowlist — the isolated local lab.
   Everything else is refused and recorded.
4. **Third-party recon is passive only.** Against a domain you don't control,
   PHANTOM gathers *public* information and makes *normal* web requests,
   respecting `robots.txt` and rate limits. It never actively scans or attacks it.
5. **Everything is audit-logged.** Every decision — allowed or refused — is
   appended to a tamper-evident, append-only log.

## The lab

The practice targets (OWASP Juice Shop and DVWA) are **intentionally
vulnerable** applications published specifically so people can learn to hack
them legally. They run locally and are bound to the host loopback so they are
not exposed to your network or the internet.

## Responsible disclosure

If you ever use passive recon and happen to notice a real exposure on a system
you don't own, do not probe further. Report it through the owner's responsible
disclosure / security contact channel. PHANTOM's third-party output is
**advisory only**.

## Not a substitute for a professional

PHANTOM is a learning tool and a research prototype. It is not a replacement for
a qualified penetration tester or a formal security assessment.

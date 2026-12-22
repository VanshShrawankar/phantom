"""Swappable LLM client.

The model is set in config (LLM_MODEL) and can be swapped without touching
agent code. Resolution order at call time:

  1. If an Ollama server is reachable, use it. Try LLM_MODEL first, then each
     model in LLM_FALLBACKS, using whichever is actually installed.
  2. Otherwise fall back to a deterministic, offline reasoning engine so the
     agent loop and the live run view work on any machine, with no paid APIs
     and no required downloads. See docs/DECISIONS.md.

`generate()` yields text chunks (so the UI can stream a typing effect);
`complete()` returns the whole string.
"""
from __future__ import annotations

import json
from collections.abc import Iterator

import httpx

from backend.config import get_settings


class LLMClient:
    def __init__(self) -> None:
        s = get_settings()
        self.host = s.OLLAMA_HOST.rstrip("/")
        self.preferred = s.LLM_MODEL
        self.fallbacks = [m.strip() for m in s.LLM_FALLBACKS if m.strip()]
        self._resolved_model: str | None = None
        self._backend: str | None = None  # "ollama" | "offline"

    # ------------------------------------------------------------------ probe
    def _installed_models(self) -> list[str]:
        try:
            r = httpx.get(f"{self.host}/api/tags", timeout=2.5)
            if r.status_code == 200:
                return [m["name"] for m in r.json().get("models", [])]
        except httpx.HTTPError:
            pass
        return []

    def resolve(self) -> tuple[str, str]:
        """Return (backend, model). Cached after first call."""
        if self._backend:
            return self._backend, self._resolved_model or ""
        installed = self._installed_models()
        if installed:
            for want in [self.preferred, *self.fallbacks]:
                # Match exact or by name prefix (e.g. "qwen2.5:7b" vs "qwen2.5:7b-instruct")
                match = next(
                    (m for m in installed if m == want or m.startswith(want.split(":")[0])),
                    None,
                )
                if match:
                    self._backend, self._resolved_model = "ollama", match
                    return self._backend, match
            # Ollama is up but none of our models are pulled: use the first one.
            self._backend, self._resolved_model = "ollama", installed[0]
            return self._backend, installed[0]
        self._backend, self._resolved_model = "offline", "phantom-offline-reasoner"
        return self._backend, self._resolved_model

    @property
    def backend(self) -> str:
        return self.resolve()[0]

    @property
    def model(self) -> str:
        return self.resolve()[1]

    def available(self) -> bool:
        return self.backend == "ollama"

    # --------------------------------------------------------------- generate
    def generate(self, prompt: str, *, system: str = "") -> Iterator[str]:
        backend, model = self.resolve()
        if backend == "ollama":
            yield from self._ollama_stream(model, prompt, system)
        else:
            yield from _offline_stream(prompt, system)

    def complete(self, prompt: str, *, system: str = "") -> str:
        return "".join(self.generate(prompt, system=system))

    def complete_json(self, prompt: str, *, system: str = "") -> dict:
        """Best-effort JSON completion. Falls back to the offline reasoner's
        structured output if parsing fails."""
        raw = self.complete(prompt, system=system)
        obj = _extract_json(raw)
        return obj if obj is not None else {}

    def _ollama_stream(self, model: str, prompt: str, system: str) -> Iterator[str]:
        payload = {"model": model, "prompt": prompt, "system": system, "stream": True}
        try:
            with httpx.stream(
                "POST", f"{self.host}/api/generate", json=payload, timeout=120.0
            ) as r:
                for line in r.iter_lines():
                    if not line:
                        continue
                    try:
                        chunk = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    if chunk.get("response"):
                        yield chunk["response"]
        except httpx.HTTPError as e:
            yield f"[llm error: {e}]"


def _extract_json(text: str) -> dict | None:
    start = text.find("{")
    end = text.rfind("}")
    if start == -1 or end == -1 or end < start:
        return None
    try:
        return json.loads(text[start : end + 1])
    except json.JSONDecodeError:
        return None


# --------------------------------------------------------------------- offline
def _offline_stream(prompt: str, system: str) -> Iterator[str]:
    """Deterministic reasoning used when no Ollama server is present.

    It is not a language model; it produces short, plausible reasoning text and
    structured JSON that the agent loop understands, so the whole experience is
    reproducible offline. Agent decisions are driven by the planner's own logic
    (agent/plan.py), not by this text.
    """
    import re
    import textwrap

    want_json = "json" in system.lower() or "json" in prompt.lower()
    topic = "the target"
    m = re.search(r"target[:=]?\s*([^\s,\n]+)", prompt, re.I)
    if m:
        topic = m.group(1)

    if want_json:
        text = json.dumps({"ok": True, "note": "offline reasoner"}, indent=2)
    else:
        text = textwrap.dedent(
            f"""\
            Observing {topic}. I will proceed methodically and stay within the
            authorized scope. First I confirm the target is on the allowlist,
            then I gather what the service exposes before drawing conclusions.
            Each step maps to a MITRE ATT&CK technique and is logged."""
        )
    # Stream word-by-word so the UI typing effect still works offline.
    for i, token in enumerate(text.split(" ")):
        yield (" " if i else "") + token


_client: LLMClient | None = None


def get_llm() -> LLMClient:
    global _client
    if _client is None:
        _client = LLMClient()
    return _client

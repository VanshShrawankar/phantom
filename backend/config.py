"""Central configuration for PHANTOM.

Values are read from environment variables (see .env.example) with safe
defaults so the app runs locally with zero setup. Nothing here enables a
network-reachable deployment by default: PHANTOM is a local lab tool.
"""
from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


class Settings:
    """Runtime settings. Instantiated once via get_settings()."""

    # --- Database ---------------------------------------------------------
    # SQLite for dev (default), Postgres for the full docker stack.
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", f"sqlite:///{DATA_DIR / 'phantom.db'}"
    )

    # --- LLM (used from Phase 2 onward) -----------------------------------
    OLLAMA_HOST: str = os.getenv("OLLAMA_HOST", "http://localhost:11434")
    # Swappable model. Falls back are tried by the LLMClient if unavailable.
    LLM_MODEL: str = os.getenv("LLM_MODEL", "qwen2.5:7b")
    LLM_FALLBACKS: list[str] = os.getenv(
        "LLM_FALLBACKS", "llama3.1:8b,qwen2.5:3b"
    ).split(",")

    # --- Safety / scope ---------------------------------------------------
    # Comma-separated hosts that MAY be actively scanned/exploited.
    # These are the isolated local lab targets ONLY.
    ALLOWLIST: list[str] = [
        h.strip()
        for h in os.getenv(
            "PHANTOM_ALLOWLIST",
            "localhost,127.0.0.1,juice-shop,dvwa,lab.phantom.local",
        ).split(",")
        if h.strip()
    ]
    # The scope lock is a core feature and cannot be disabled via env.
    # This flag only exists so tests can assert it is always True.
    SCOPE_LOCK_ENABLED: bool = True

    AUDIT_LOG_PATH: Path = Path(
        os.getenv("PHANTOM_AUDIT_LOG", str(DATA_DIR / "audit.log"))
    )

    # Passive recon politeness.
    RECON_USER_AGENT: str = os.getenv(
        "PHANTOM_USER_AGENT", "phantom-osint/0.1 (+authorized-research)"
    )
    RECON_RATE_LIMIT_SECONDS: float = float(
        os.getenv("PHANTOM_RECON_RATE_LIMIT", "1.0")
    )
    RESPECT_ROBOTS_TXT: bool = _env_bool("PHANTOM_RESPECT_ROBOTS", True)

    # --- App --------------------------------------------------------------
    APP_NAME: str = "PHANTOM"
    APP_VERSION: str = "0.1.0"
    CORS_ORIGINS: list[str] = os.getenv(
        "PHANTOM_CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")


@lru_cache
def get_settings() -> Settings:
    return Settings()

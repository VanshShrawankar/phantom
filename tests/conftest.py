"""Shared test setup.

Force the LLM client offline for the whole suite by pointing OLLAMA_HOST at a
closed port *before* backend.config is imported. This keeps tests hermetic and
fast on any machine, whether or not a real Ollama server happens to be running.
Tests that exercise the AI path do so with a stubbed decider instead.
"""
from __future__ import annotations

import os

os.environ["OLLAMA_HOST"] = "http://127.0.0.1:1"
os.environ.setdefault("PHANTOM_AUDIT_LOG", "/tmp/phantom_test_audit.log")

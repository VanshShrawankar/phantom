"""Pydantic request/response models for the API."""
from __future__ import annotations

from pydantic import BaseModel


class AuthorizeRequest(BaseModel):
    action: str
    target: str | None = None
    actor: str = "user"


class DecisionResponse(BaseModel):
    allowed: bool
    classification: str
    reason: str
    normalized_target: str | None


class TargetIn(BaseModel):
    host: str
    label: str = ""
    kind: str = "lab"


class TargetOut(BaseModel):
    id: int
    host: str
    label: str
    kind: str
    authorized: bool

    class Config:
        from_attributes = True


class HealthResponse(BaseModel):
    app: str
    version: str
    status: str
    scope_lock: bool
    allowlist: list[str]

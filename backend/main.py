"""PHANTOM FastAPI application entrypoint.

Run locally:  uvicorn backend.main:app --reload
Docs at:      http://localhost:8000/docs
"""
from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.bench_routes import router as bench_router
from backend.api.kb_routes import router as kb_router
from backend.api.recon_routes import router as recon_router
from backend.api.report_routes import router as report_router
from backend.api.routes import router as api_router
from backend.api.run_routes import router as run_router
from backend.api.run_routes import ws_router
from backend.config import get_settings
from backend.db import init_db

settings = get_settings()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title=f"{settings.APP_NAME} API",
    version=settings.APP_VERSION,
    description=(
        "Autonomous AI red-team platform for AUTHORIZED lab use only. "
        "Every action is gated by the scope engine and audit-logged."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
app.include_router(recon_router)
app.include_router(run_router)
app.include_router(ws_router)
app.include_router(kb_router)
app.include_router(bench_router)
app.include_router(report_router)


@app.get("/")
def root() -> dict:
    return {
        "name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "docs": "/docs",
        "notice": "Authorized use only. Active actions are allowlist-gated.",
    }

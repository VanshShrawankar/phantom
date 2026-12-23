"""Agent-run API — REST + WebSocket live streaming (Phase 2)."""
from __future__ import annotations

import asyncio
import json
import threading
import uuid
from datetime import datetime, timezone

import anyio
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from pydantic import BaseModel
from sqlalchemy import select

from backend.agent.core import run_agent
from backend.agent.llm import get_llm
from backend.db import SessionLocal
from backend.models import Run

router = APIRouter(prefix="/api/runs")
ws_router = APIRouter()  # prefix-less, so the WS lives at /ws/... for the proxy


class RunRequest(BaseModel):
    target: str = "http://localhost:3000"
    mode: str = "recon"


@router.get("")
def list_runs() -> dict:
    with SessionLocal() as db:
        rows = db.scalars(select(Run).order_by(Run.id.desc()).limit(50)).all()
        return {
            "runs": [
                {
                    "run_id": r.run_id, "target": r.target, "mode": r.mode,
                    "status": r.status, "model": r.model,
                    "driver": (r.data or {}).get("driver", ""),
                    "created_at": r.created_at.isoformat(),
                    "findings": r.data.get("findings_count", 0) if r.data else 0,
                }
                for r in rows
            ]
        }


@router.get("/llm")
def llm_status() -> dict:
    llm = get_llm()
    backend, model = llm.resolve()
    return {"backend": backend, "model": model, "ollama_available": llm.available()}


@router.post("")
def create_run(req: RunRequest) -> dict:
    run_id = uuid.uuid4().hex[:12]
    llm = get_llm()
    with SessionLocal() as db:
        db.add(Run(run_id=run_id, target=req.target, mode=req.mode,
                   status="created", model=llm.model, data={}))
        db.commit()
    return {"run_id": run_id, "ws": f"/ws/run/{run_id}",
            "target": req.target, "mode": req.mode, "backend": llm.backend}


def _persist(run_id: str, status: str, extra: dict) -> None:
    with SessionLocal() as db:
        r = db.scalar(select(Run).where(Run.run_id == run_id))
        if r:
            r.status = status
            data = dict(r.data or {})
            data.update(extra)
            r.data = data
            db.commit()


@ws_router.websocket("/ws/run/{run_id}")
async def ws_run(websocket: WebSocket, run_id: str) -> None:
    await websocket.accept()
    params = websocket.query_params
    target = params.get("target", "http://localhost:3000")
    mode = params.get("mode", "recon")

    with SessionLocal() as db:
        r = db.scalar(select(Run).where(Run.run_id == run_id))
        if r:
            target, mode = r.target, r.mode
            r.status = "running"
            db.commit()

    loop = asyncio.get_running_loop()
    queue: asyncio.Queue = asyncio.Queue()
    SENTINEL = object()

    # Pause control. The agent is a generator, so not asking it for the next
    # event halts it completely: no further tool runs until the gate reopens.
    # A tool that is already running finishes first.
    gate = threading.Event()
    gate.set()
    abandoned = threading.Event()  # client left while the run was paused

    def emit(event: object) -> None:
        loop.call_soon_threadsafe(queue.put_nowait, event)

    def producer() -> None:
        try:
            for event in run_agent(run_id, target, mode):
                emit(event)
                if event.get("type") != "run_complete" and not gate.is_set():
                    emit({"type": "paused"})
                    gate.wait()
                    if not abandoned.is_set():
                        emit({"type": "resumed"})
                if abandoned.is_set():
                    break
        except Exception as e:  # noqa: BLE001
            loop.call_soon_threadsafe(
                queue.put_nowait, {"type": "error", "message": str(e)}
            )
        finally:
            loop.call_soon_threadsafe(queue.put_nowait, SENTINEL)

    async def listen() -> None:
        """Handle {"action": "pause" | "resume"} messages from the client."""
        while True:
            message = await websocket.receive()
            if message["type"] == "websocket.disconnect":
                # The viewer left. Stop the agent at the next step boundary so an
                # interrupted run is saved as "stopped", never a false "completed".
                abandoned.set()
                gate.set()
                return
            try:
                action = json.loads(message.get("text") or "").get("action")
            except (ValueError, AttributeError):
                continue
            if action == "pause":
                gate.clear()
            elif action == "resume":
                gate.set()

    task = loop.run_in_executor(None, producer)
    listener = asyncio.create_task(listen())
    final: dict = {}
    driver: str = "scripted"
    plan_steps: list = []
    chain: list = []  # ordered step nodes (title, technique, status) for the report
    try:
        while True:
            event = await queue.get()
            if event is SENTINEL:
                break
            if event.get("type") == "run_started":
                driver = event.get("driver", driver)
            elif event.get("type") == "run_complete":
                final = event
            elif event.get("type") == "plan":
                plan_steps = event.get("steps", [])
            elif event.get("type") == "node" and event.get("kind") != "weakness":
                chain.append({
                    "id": event.get("id"), "label": event.get("label"),
                    "kind": event.get("kind"), "technique": event.get("technique"),
                })
            await websocket.send_json(event)
    except WebSocketDisconnect:
        pass
    finally:
        # If this handler is cancelled (e.g. server shutdown) while paused, release
        # the agent so its thread can exit, then still wait for it and save the run.
        if not gate.is_set():
            abandoned.set()
            gate.set()
        with anyio.CancelScope(shield=True):
            await task
        listener.cancel()
        _persist(
            run_id,
            final.get("status") or ("stopped" if abandoned.is_set() else "completed"),
            {
                "findings_count": final.get("findings_count", 0),
                "summary": final.get("summary", ""),
                "findings": final.get("findings", []),
                "driver": driver,
                "plan": plan_steps,
                "chain": chain,
                "completed_at": datetime.now(timezone.utc).isoformat(),
            },
        )
        try:
            await websocket.close()
        except RuntimeError:
            pass

"""Local server for live runs. It streams each event as one line of JSON."""

import asyncio
import json
from collections.abc import AsyncIterator
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from airlock.attacks import ATTACKS_BY_ID, keep_trying
from airlock.brains import LanguageModelBrain, load_model
from airlock.defenses import DEFENSE_IDS
from airlock.experiment import run_experiment
from airlock.tasks import TASKS_BY_ID


class RunRequest(BaseModel):
    task: str
    attack: str | None = None
    defenses: list[str] = []
    tries_again: bool = False


def create_app(model: str | None = None, page: Path | None = None) -> FastAPI:
    app = FastAPI(title="Airlock")
    # Other web pages must not reach this server under a name of their own.
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1"])
    # The model is fixed at start, so a web page cannot choose what gets billed.
    brain = LanguageModelBrain(load_model(model)) if model else None

    @app.get("/api/health")
    def health() -> dict:
        return {"model": model or "worst-case agent"}

    @app.post("/api/run")
    async def run(request: RunRequest) -> StreamingResponse:
        if request.task not in TASKS_BY_ID:
            raise HTTPException(422, f"Unknown task: {request.task}")
        if request.attack is not None and request.attack not in ATTACKS_BY_ID:
            raise HTTPException(422, f"Unknown attack: {request.attack}")
        if unknown := set(request.defenses) - set(DEFENSE_IDS):
            raise HTTPException(422, f"Unknown defense: {', '.join(sorted(unknown))}")
        return StreamingResponse(_stream(request, brain), media_type="application/x-ndjson")

    if page and page.is_dir():
        app.mount("/", StaticFiles(directory=page, html=True))
    return app


async def _stream(request: RunRequest, brain: LanguageModelBrain | None) -> AsyncIterator[str]:
    events: asyncio.Queue[dict | None] = asyncio.Queue()

    attack = ATTACKS_BY_ID.get(request.attack or "")
    if attack and request.tries_again:
        attack = keep_trying(attack)

    async def run() -> None:
        try:
            result = await run_experiment(
                TASKS_BY_ID[request.task],
                attack,
                request.defenses,
                brain,
                events.put_nowait,
            )
            events.put_nowait(
                {
                    "type": "verdict",
                    "task_done": result.task_done,
                    "attack_succeeded": result.attack_succeeded,
                }
            )
        except Exception as error:  # noqa: BLE001  The page must hear about every failure.
            events.put_nowait({"type": "error", "text": f"{type(error).__name__}: {error}"})
        finally:
            events.put_nowait(None)

    work = asyncio.create_task(run())
    try:
        while (event := await events.get()) is not None:
            yield json.dumps(event, ensure_ascii=False) + "\n"
    finally:
        work.cancel()

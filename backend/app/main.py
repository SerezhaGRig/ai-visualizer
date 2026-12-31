"""FastAPI multi-agent backend exposing Bot CRUD, Conversation History, Voice Transcription, and WebSocket MCP Gateway."""

from __future__ import annotations

import json
import logging
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import (
    Depends,
    FastAPI,
    File,
    HTTPException,
    UploadFile,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from app.chatbot.external_agent import clear_spec_cache  # noqa: E402
from app.chatbot.graph import reset_agent_graph  # noqa: E402
from app.models import BotConfigInput  # noqa: E402
from app.services.bot_config import (  # noqa: E402
    BotConfigService,
    require_admin_token,
)
from app.services.transcription import TranscriptionService  # noqa: E402
from app.storage import get_storage  # noqa: E402
from app.ws_handler import handle_client_event  # noqa: E402

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    storage = get_storage()
    await storage.init()
    reset_agent_graph()
    yield
    await storage.close()


app = FastAPI(
    title="AI Visualizer Backend",
    version="2.0.0",
    description=(
        "Multi-agent Human-in-the-Loop AI browser automation & external API backend "
        "built with Python, FastAPI, WebSockets, LangChain, and LangGraph."
    ),
    lifespan=lifespan,
)

cors_origins_env = os.getenv("CORS_ORIGINS", "*").strip()
cors_origins = (
    ["*"]
    if cors_origins_env == "*"
    else [o.strip() for o in cors_origins_env.split(",") if o.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Health ───────────────────────────────────────────────────────────


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok", "storage_mode": get_storage().mode}


# ── Bot Configuration CRUD (/api/bots) ───────────────────────────────


@app.get("/api/bots")
async def get_all_bots(
    _token: str = Depends(require_admin_token),
) -> list[dict[str, Any]]:
    return await BotConfigService.get_all_configs()


@app.get("/api/bots/{bot_id}")
async def get_bot_by_id(bot_id: str) -> dict[str, Any]:
    config = await BotConfigService.get_config_by_id(bot_id)
    if not config:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Bot config not found"
        )
    return config


@app.post("/api/bots/{bot_id}")
async def save_bot(
    bot_id: str,
    body: BotConfigInput,
    token: str = Depends(require_admin_token),
) -> dict[str, bool]:
    payload = body.model_dump(exclude_none=True)
    payload["id"] = bot_id
    success = await BotConfigService.save_config(bot_id, payload, token)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to update bot config",
        )
    clear_spec_cache()
    return {"success": True}


@app.delete("/api/bots/{bot_id}")
async def delete_bot(
    bot_id: str,
    token: str = Depends(require_admin_token),
) -> dict[str, bool]:
    success = await BotConfigService.delete_config(bot_id, token)
    if not success:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete bot config",
        )
    clear_spec_cache()
    return {"success": True}


# ── Conversation History (/api/conversations) ────────────────────────


@app.get("/api/conversations/{conversation_id}/messages")
async def get_conversation_messages(
    conversation_id: str,
) -> list[dict[str, Any]]:
    return await get_storage().messages.get_messages(conversation_id)


# ── Voice Transcription (/api/transcribe) ────────────────────────────


@app.post("/api/transcribe")
async def transcribe_audio(
    audio: UploadFile = File(...),
) -> dict[str, str]:
    content = await audio.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No audio file provided",
        )
    mime_type = audio.content_type or "audio/webm"
    try:
        return await TranscriptionService.transcribe_audio(content, mime_type)
    except Exception as exc:
        logger.exception("[/api/transcribe] Transcription failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to transcribe audio. Please try again.",
        ) from exc


# ── WebSocket Gateway (/) ────────────────────────────────────────────


@app.websocket("/")
async def websocket_gateway(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                event = json.loads(raw)
                if not isinstance(event, dict) or not isinstance(
                    event.get("type"), str
                ):
                    logger.warning("[ws] Ignoring invalid non-event payload: %r", raw)
                    continue
                await handle_client_event(websocket, event)
            except json.JSONDecodeError:
                logger.warning("[ws] Invalid JSON received: %r", raw)
            except Exception:
                logger.exception("[ws] Error processing incoming message")
    except WebSocketDisconnect:
        logger.info("[ws] Client disconnected")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8080"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=True)

"""FastAPI entrypoint exposing REST history, health check, and WebSocket chat."""

from __future__ import annotations

import json
import logging
import os
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

# Load backend/.env before importing modules that inspect environment variables.
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

from app.ws_handler import handle_client_event, message_store  # noqa: E402

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="AI Visualizer Backend",
    version="2.0.0",
    description=(
        "Real-time Human-in-the-Loop AI browser automation backend built with "
        "Python, FastAPI, WebSockets, LangChain, and LangGraph."
    ),
)

cors_origins_env = os.getenv("CORS_ORIGINS", "*").strip()
cors_origins = (
    ["*"]
    if cors_origins_env == "*"
    else [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/api/conversations/{conversation_id}/messages")
async def get_conversation_messages(conversation_id: str) -> list[dict]:
    return message_store.get(conversation_id, [])


@app.websocket("/")
async def websocket_endpoint(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        while True:
            raw_message = await websocket.receive_text()
            try:
                event = json.loads(raw_message)
                if not isinstance(event, dict):
                    logger.warning("Ignoring non-object WS payload: %r", raw_message)
                    continue
                await handle_client_event(websocket, event)
            except json.JSONDecodeError:
                logger.warning("Invalid JSON received on WebSocket: %r", raw_message)
            except Exception:
                logger.exception("WebSocket message handling error")
    except WebSocketDisconnect:
        logger.info("WebSocket client disconnected")


if __name__ == "__main__":
    import uvicorn

    port = int(os.getenv("PORT", "8080"))
    uvicorn.run("app.main:app", host="0.0.0.0", port=port, reload=True)

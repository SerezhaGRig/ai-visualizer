"""Bot configuration service and admin token helpers."""

from __future__ import annotations

import os
from typing import Any

from fastapi import HTTPException, Request, status

from app.storage import get_storage


def extract_bearer_token(request: Request) -> str | None:
    auth = request.headers.get("authorization") or request.headers.get("Authorization")
    if not auth:
        return None
    if auth.lower().startswith("bearer "):
        return auth[7:].strip()
    return auth.strip()


def require_admin_token(request: Request) -> str:
    token = extract_bearer_token(request)
    required = os.getenv("BOT_CONFIG_ADMIN_TOKEN", "").strip()
    if not required or token != required:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized: Invalid or missing admin token.",
        )
    return token


class BotConfigService:
    @staticmethod
    async def get_all_configs() -> list[dict[str, Any]]:
        return await get_storage().bot_configs.get_all_configs()

    @staticmethod
    async def get_config_by_id(bot_id: str) -> dict[str, Any] | None:
        return await get_storage().bot_configs.get_config_by_id(bot_id)

    @staticmethod
    async def save_config(
        bot_id: str, config: dict[str, Any], token: str | None = None
    ) -> bool:
        return await get_storage().bot_configs.save_config(bot_id, config, token)

    @staticmethod
    async def delete_config(bot_id: str, token: str | None = None) -> bool:
        return await get_storage().bot_configs.delete_config(bot_id, token)

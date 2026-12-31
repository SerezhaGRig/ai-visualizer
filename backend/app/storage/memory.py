"""In-memory storage adapters for messages, bot configurations, and tool approval audits."""

from __future__ import annotations

import copy
import logging
import os
from typing import Any

from langgraph.checkpoint.memory import MemorySaver

from app.models import BotConfig

logger = logging.getLogger(__name__)


def _default_bot() -> dict[str, Any]:
    return BotConfig(
        id="default",
        name="Default Assistant",
        capabilities=["browser"],
    ).to_payload()


class MemoryMessageStore:
    def __init__(self) -> None:
        self._conversations: dict[str, dict[str, Any]] = {}
        self._messages: dict[str, list[dict[str, Any]]] = {}

    async def ensure_conversation(self, conversation_id: str) -> dict[str, Any]:
        conv = self._conversations.get(conversation_id)
        if conv is None:
            conv = {"id": conversation_id, "capabilities": []}
            self._conversations[conversation_id] = conv
        return conv

    async def get_messages(self, conversation_id: str) -> list[dict[str, Any]]:
        msgs = self._messages.get(conversation_id) or []
        return copy.deepcopy(msgs)

    async def get_message_by_id(
        self, conversation_id: str, message_id: str
    ) -> dict[str, Any] | None:
        for msg in self._messages.get(conversation_id) or []:
            if msg.get("id") == message_id:
                return copy.deepcopy(msg)
        return None

    async def add_message(
        self, conversation_id: str, message: dict[str, Any]
    ) -> None:
        await self.ensure_conversation(conversation_id)
        self._messages.setdefault(conversation_id, []).append(copy.deepcopy(message))

    async def update_message(
        self, conversation_id: str, message: dict[str, Any]
    ) -> None:
        msg_id = message.get("id")
        if not msg_id:
            return
        msgs = self._messages.get(conversation_id) or []
        for idx, existing in enumerate(msgs):
            if existing.get("id") == msg_id:
                merged = {**existing, **copy.deepcopy(message)}
                # Remove keys explicitly cleared to None
                msgs[idx] = {k: v for k, v in merged.items() if v is not None}
                return

    async def set_capabilities(
        self, conversation_id: str, capabilities: list[str]
    ) -> None:
        conv = await self.ensure_conversation(conversation_id)
        conv["capabilities"] = list(capabilities)

    async def get_capabilities(self, conversation_id: str) -> list[str]:
        conv = self._conversations.get(conversation_id)
        if not conv:
            return []
        return list(conv.get("capabilities") or [])

    def clear(self) -> None:
        self._conversations.clear()
        self._messages.clear()


class MemoryBotConfigStore:
    def __init__(self) -> None:
        self._configs: dict[str, dict[str, Any]] = {"default": _default_bot()}

    async def get_all_configs(self) -> list[dict[str, Any]]:
        return [copy.deepcopy(c) for c in self._configs.values()]

    async def get_config_by_id(self, bot_id: str) -> dict[str, Any] | None:
        found = self._configs.get(bot_id)
        if found is not None:
            return copy.deepcopy(found)
        default = self._configs.get("default")
        return copy.deepcopy(default) if default is not None else None

    async def get_exact_config_by_id(self, bot_id: str) -> dict[str, Any] | None:
        found = self._configs.get(bot_id)
        return copy.deepcopy(found) if found is not None else None

    async def save_config(
        self, bot_id: str, config: dict[str, Any], token: str | None = None
    ) -> bool:
        required_token = os.getenv("BOT_CONFIG_ADMIN_TOKEN", "").strip()
        if required_token and token != required_token:
            logger.warning(
                "[MemoryBotConfigStore] Unauthorized attempt to save bot config: %s",
                bot_id,
            )
            return False
        stored = {**copy.deepcopy(config), "id": bot_id}
        self._configs[bot_id] = stored
        logger.info("[MemoryBotConfigStore] Saved bot config: %s", bot_id)
        return True

    async def delete_config(
        self, bot_id: str, token: str | None = None
    ) -> bool:
        required_token = os.getenv("BOT_CONFIG_ADMIN_TOKEN", "").strip()
        if required_token and token != required_token:
            logger.warning(
                "[MemoryBotConfigStore] Unauthorized attempt to delete bot config: %s",
                bot_id,
            )
            return False
        existed = self._configs.pop(bot_id, None) is not None
        logger.info("[MemoryBotConfigStore] Deleted bot config: %s (%s)", bot_id, existed)
        return existed

    def reset(self) -> None:
        self._configs = {"default": _default_bot()}


class MemoryToolApprovalStore:
    def __init__(self) -> None:
        self.records: list[dict[str, Any]] = []

    async def record_approval(self, record: dict[str, Any]) -> None:
        self.records.append(copy.deepcopy(record))

    def clear(self) -> None:
        self.records.clear()


def create_memory_checkpointer() -> MemorySaver:
    return MemorySaver()

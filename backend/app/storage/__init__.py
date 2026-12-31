"""Storage manager selecting In-Memory (default) or PostgreSQL adapters via STORAGE_MODE."""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Any

from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.checkpoint.memory import MemorySaver

from app.storage.memory import (
    MemoryBotConfigStore,
    MemoryMessageStore,
    MemoryToolApprovalStore,
)

logger = logging.getLogger(__name__)


def get_storage_mode() -> str:
    mode = os.getenv("STORAGE_MODE", "memory").strip().lower()
    return "postgres" if mode == "postgres" else "memory"


class StorageManager:
    def __init__(self) -> None:
        self.mode: str = "memory"
        self.messages: Any = MemoryMessageStore()
        self.bot_configs: Any = MemoryBotConfigStore()
        self.tool_approvals: Any = MemoryToolApprovalStore()
        self.checkpointer: BaseCheckpointSaver = MemorySaver()
        self._pg_pool: Any = None
        self._initialized: bool = False

    async def init(self) -> None:
        if self._initialized:
            return
        self.mode = get_storage_mode()

        if self.mode == "postgres":
            database_url = os.getenv("DATABASE_URL", "").strip()
            if not database_url:
                logger.warning(
                    "STORAGE_MODE=postgres set without DATABASE_URL; falling back to in-memory storage."
                )
                self.mode = "memory"
            else:
                try:
                    from app.storage.postgres import (
                        PostgresBotConfigStore,
                        PostgresMessageStore,
                        PostgresToolApprovalStore,
                        init_postgres_pool_and_saver,
                    )

                    pool, saver = await asyncio.to_thread(
                        init_postgres_pool_and_saver, database_url
                    )
                    self._pg_pool = pool
                    self.messages = PostgresMessageStore(pool)
                    self.bot_configs = PostgresBotConfigStore(pool)
                    self.tool_approvals = PostgresToolApprovalStore(pool)
                    self.checkpointer = saver
                    logger.info("Storage initialized in POSTGRES mode.")
                except Exception:
                    logger.exception(
                        "Failed to initialize PostgreSQL storage; falling back to in-memory mode."
                    )
                    self.mode = "memory"

        if self.mode == "memory":
            logger.info("Storage initialized in MEMORY mode.")

        self._initialized = True

    async def close(self) -> None:
        if self._pg_pool is not None:
            try:
                await asyncio.to_thread(self._pg_pool.close)
            except Exception:
                logger.exception("Error closing PostgreSQL connection pool")
            self._pg_pool = None
        self._initialized = False

    def reset_memory(self) -> None:
        self.mode = "memory"
        self.messages = MemoryMessageStore()
        self.bot_configs = MemoryBotConfigStore()
        self.tool_approvals = MemoryToolApprovalStore()
        self.checkpointer = MemorySaver()
        self._initialized = True


_storage_manager = StorageManager()


def get_storage() -> StorageManager:
    return _storage_manager

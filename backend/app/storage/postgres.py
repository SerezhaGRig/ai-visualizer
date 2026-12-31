"""PostgreSQL storage adapters and thread-pooled LangGraph Postgres checkpointer."""

from __future__ import annotations

import asyncio
import json
import logging
import os
from collections.abc import AsyncIterator, Sequence
from datetime import datetime, timezone
from typing import Any

from langchain_core.runnables import RunnableConfig
from langgraph.checkpoint.base import (
    ChannelVersions,
    Checkpoint,
    CheckpointMetadata,
    CheckpointTuple,
)
from langgraph.checkpoint.postgres import PostgresSaver
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from app.storage.memory import (
    MemoryBotConfigStore,
    MemoryMessageStore,
    MemoryToolApprovalStore,
    _default_bot,
)

logger = logging.getLogger(__name__)

_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    capabilities TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    interactive_components JSONB,
    tool_requests JSONB,
    is_hidden BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_hidden BOOLEAN DEFAULT FALSE;
CREATE INDEX IF NOT EXISTS idx_messages_conversation_id ON messages(conversation_id);

CREATE TABLE IF NOT EXISTS tool_approvals (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    message_id TEXT NOT NULL,
    component_id TEXT NOT NULL,
    action_id TEXT NOT NULL,
    status TEXT NOT NULL,
    selected_items JSONB,
    tool_requests JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tool_approvals_conversation_id ON tool_approvals(conversation_id);

CREATE TABLE IF NOT EXISTS bot_configs (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    system_prompt TEXT,
    data_sources JSONB,
    capabilities JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
"""


class ThreadPoolPostgresSaver(PostgresSaver):
    """Wraps sync `PostgresSaver` methods with `asyncio.to_thread`.

    Works cleanly across all platforms and event loops, including Windows
    `ProactorEventLoop` where `psycopg.AsyncConnection` is unsupported.
    """

    async def aget_tuple(self, config: RunnableConfig) -> CheckpointTuple | None:
        return await asyncio.to_thread(self.get_tuple, config)

    async def alist(
        self,
        config: RunnableConfig | None,
        *,
        filter: dict[str, Any] | None = None,
        before: RunnableConfig | None = None,
        limit: int | None = None,
    ) -> AsyncIterator[CheckpointTuple]:
        items = await asyncio.to_thread(
            lambda: list(self.list(config, filter=filter, before=before, limit=limit))
        )
        for item in items:
            yield item

    async def aput(
        self,
        config: RunnableConfig,
        checkpoint: Checkpoint,
        metadata: CheckpointMetadata,
        new_versions: ChannelVersions,
    ) -> RunnableConfig:
        return await asyncio.to_thread(
            self.put, config, checkpoint, metadata, new_versions
        )

    async def aput_writes(
        self,
        config: RunnableConfig,
        writes: Sequence[tuple[str, Any]],
        task_id: str,
        task_path: str = "",
    ) -> None:
        await asyncio.to_thread(self.put_writes, config, writes, task_id, task_path)

    async def adelete_thread(self, thread_id: str) -> None:
        await asyncio.to_thread(self.delete_thread, thread_id)


def _row_to_message(row: dict[str, Any]) -> dict[str, Any]:
    created_at = row.get("created_at")
    if isinstance(created_at, datetime):
        iso = created_at.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
    else:
        iso = str(created_at or datetime.now(timezone.utc).isoformat())

    payload: dict[str, Any] = {
        "id": row["id"],
        "role": row["role"],
        "content": row["content"],
        "created_at": iso,
    }
    if row.get("interactive_components") is not None:
        payload["interactive_components"] = row["interactive_components"]
    if row.get("tool_requests") is not None:
        payload["tool_requests"] = row["tool_requests"]
    if row.get("is_hidden"):
        payload["isHidden"] = True
    return payload


def _row_to_bot_config(row: dict[str, Any]) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "id": row["id"],
        "name": row["name"],
    }
    if row.get("system_prompt"):
        payload["systemPrompt"] = row["system_prompt"]
    if row.get("data_sources") is not None:
        payload["dataSources"] = row["data_sources"]
    if row.get("capabilities") is not None:
        payload["capabilities"] = row["capabilities"]
    return payload


class PostgresMessageStore:
    def __init__(self, pool: ConnectionPool | None) -> None:
        self._pool = pool
        self._fallback = MemoryMessageStore()

    async def ensure_conversation(self, conversation_id: str) -> dict[str, Any] | None:
        if self._pool is None:
            return await self._fallback.ensure_conversation(conversation_id)

        def _query() -> dict[str, Any] | None:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO conversations (id, capabilities)
                    VALUES (%s, '{}')
                    ON CONFLICT (id) DO NOTHING
                    """,
                    (conversation_id,),
                )
                cur.execute(
                    "SELECT id, capabilities FROM conversations WHERE id = %s",
                    (conversation_id,),
                )
                return cur.fetchone()

        return await asyncio.to_thread(_query)

    async def get_messages(self, conversation_id: str) -> list[dict[str, Any]]:
        if self._pool is None:
            return await self._fallback.get_messages(conversation_id)

        def _query() -> list[dict[str, Any]]:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, role, content, interactive_components, tool_requests,
                           is_hidden, created_at
                    FROM messages
                    WHERE conversation_id = %s
                    ORDER BY created_at ASC
                    """,
                    (conversation_id,),
                )
                return [_row_to_message(r) for r in cur.fetchall()]

        return await asyncio.to_thread(_query)

    async def get_message_by_id(
        self, conversation_id: str, message_id: str
    ) -> dict[str, Any] | None:
        if self._pool is None:
            return await self._fallback.get_message_by_id(conversation_id, message_id)

        def _query() -> dict[str, Any] | None:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, role, content, interactive_components, tool_requests,
                           is_hidden, created_at
                    FROM messages
                    WHERE id = %s AND conversation_id = %s
                    """,
                    (message_id, conversation_id),
                )
                row = cur.fetchone()
                return _row_to_message(row) if row else None

        return await asyncio.to_thread(_query)

    async def add_message(
        self, conversation_id: str, message: dict[str, Any]
    ) -> None:
        if self._pool is None:
            await self._fallback.add_message(conversation_id, message)
            return

        await self.ensure_conversation(conversation_id)

        def _insert() -> None:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO messages (
                        id, conversation_id, role, content,
                        interactive_components, tool_requests, is_hidden, created_at
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, COALESCE(%s::timestamptz, NOW()))
                    ON CONFLICT (id) DO UPDATE SET
                        content = EXCLUDED.content,
                        interactive_components = EXCLUDED.interactive_components,
                        tool_requests = EXCLUDED.tool_requests,
                        is_hidden = EXCLUDED.is_hidden
                    """,
                    (
                        message["id"],
                        conversation_id,
                        message["role"],
                        message["content"],
                        (
                            json.dumps(message["interactive_components"])
                            if message.get("interactive_components") is not None
                            else None
                        ),
                        (
                            json.dumps(message["tool_requests"])
                            if message.get("tool_requests") is not None
                            else None
                        ),
                        bool(message.get("isHidden", False)),
                        message.get("created_at"),
                    ),
                )

        await asyncio.to_thread(_insert)

    async def update_message(
        self, conversation_id: str, message: dict[str, Any]
    ) -> None:
        if self._pool is None:
            await self._fallback.update_message(conversation_id, message)
            return

        def _update() -> None:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE messages
                    SET content = COALESCE(%s, content),
                        interactive_components = %s,
                        tool_requests = COALESCE(%s, tool_requests),
                        is_hidden = COALESCE(%s, is_hidden)
                    WHERE id = %s AND conversation_id = %s
                    """,
                    (
                        message.get("content"),
                        (
                            json.dumps(message["interactive_components"])
                            if message.get("interactive_components") is not None
                            else None
                        ),
                        (
                            json.dumps(message["tool_requests"])
                            if message.get("tool_requests") is not None
                            else None
                        ),
                        message.get("isHidden"),
                        message["id"],
                        conversation_id,
                    ),
                )

        await asyncio.to_thread(_update)

    async def set_capabilities(
        self, conversation_id: str, capabilities: list[str]
    ) -> None:
        if self._pool is None:
            await self._fallback.set_capabilities(conversation_id, capabilities)
            return

        def _upsert() -> None:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO conversations (id, capabilities, updated_at)
                    VALUES (%s, %s, NOW())
                    ON CONFLICT (id) DO UPDATE SET
                        capabilities = EXCLUDED.capabilities,
                        updated_at = NOW()
                    """,
                    (conversation_id, capabilities),
                )

        await asyncio.to_thread(_upsert)

    async def get_capabilities(self, conversation_id: str) -> list[str]:
        if self._pool is None:
            return await self._fallback.get_capabilities(conversation_id)

        def _query() -> list[str]:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    "SELECT capabilities FROM conversations WHERE id = %s",
                    (conversation_id,),
                )
                row = cur.fetchone()
                return list((row or {}).get("capabilities") or [])

        return await asyncio.to_thread(_query)


class PostgresBotConfigStore:
    def __init__(self, pool: ConnectionPool | None) -> None:
        self._pool = pool
        self._fallback = MemoryBotConfigStore()

    async def get_all_configs(self) -> list[dict[str, Any]]:
        if self._pool is None:
            return await self._fallback.get_all_configs()

        def _query() -> list[dict[str, Any]]:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, name, system_prompt, data_sources, capabilities
                    FROM bot_configs
                    ORDER BY created_at ASC
                    """
                )
                rows = cur.fetchall()
                return [_row_to_bot_config(r) for r in rows] or [_default_bot()]

        return await asyncio.to_thread(_query)

    async def get_config_by_id(self, bot_id: str) -> dict[str, Any] | None:
        if self._pool is None:
            return await self._fallback.get_config_by_id(bot_id)

        def _query() -> dict[str, Any]:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, name, system_prompt, data_sources, capabilities
                    FROM bot_configs
                    WHERE id = %s
                    """,
                    (bot_id,),
                )
                row = cur.fetchone()
                return _row_to_bot_config(row) if row else _default_bot()

        return await asyncio.to_thread(_query)

    async def save_config(
        self, bot_id: str, config: dict[str, Any], token: str | None = None
    ) -> bool:
        required = os.getenv("BOT_CONFIG_ADMIN_TOKEN", "").strip()
        if required and token != required:
            return False
        if self._pool is None:
            return await self._fallback.save_config(bot_id, config, token)

        def _upsert() -> bool:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO bot_configs (
                        id, name, system_prompt, data_sources, capabilities, updated_at
                    )
                    VALUES (%s, %s, %s, %s, %s, NOW())
                    ON CONFLICT (id) DO UPDATE SET
                        name = EXCLUDED.name,
                        system_prompt = EXCLUDED.system_prompt,
                        data_sources = EXCLUDED.data_sources,
                        capabilities = EXCLUDED.capabilities,
                        updated_at = NOW()
                    """,
                    (
                        bot_id,
                        config["name"],
                        config.get("systemPrompt"),
                        (
                            json.dumps(config["dataSources"])
                            if config.get("dataSources") is not None
                            else None
                        ),
                        (
                            json.dumps(config["capabilities"])
                            if config.get("capabilities") is not None
                            else None
                        ),
                    ),
                )
            return True

        return await asyncio.to_thread(_upsert)

    async def delete_config(
        self, bot_id: str, token: str | None = None
    ) -> bool:
        required = os.getenv("BOT_CONFIG_ADMIN_TOKEN", "").strip()
        if required and token != required:
            return False
        if self._pool is None:
            return await self._fallback.delete_config(bot_id, token)

        def _delete() -> bool:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute("DELETE FROM bot_configs WHERE id = %s", (bot_id,))
                return (cur.rowcount or 0) > 0

        return await asyncio.to_thread(_delete)


class PostgresToolApprovalStore:
    def __init__(self, pool: ConnectionPool | None) -> None:
        self._pool = pool
        self._fallback = MemoryToolApprovalStore()

    async def record_approval(self, record: dict[str, Any]) -> None:
        if self._pool is None:
            await self._fallback.record_approval(record)
            return

        def _insert() -> None:
            assert self._pool is not None
            with self._pool.connection() as conn, conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO tool_approvals (
                        id, conversation_id, message_id, component_id,
                        action_id, status, selected_items, tool_requests
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    (
                        record["id"],
                        record["conversation_id"],
                        record["message_id"],
                        record["component_id"],
                        record["action_id"],
                        record["status"],
                        (
                            json.dumps(record["selected_items"])
                            if record.get("selected_items") is not None
                            else None
                        ),
                        (
                            json.dumps(record["tool_requests"])
                            if record.get("tool_requests") is not None
                            else None
                        ),
                    ),
                )

        try:
            await asyncio.to_thread(_insert)
        except Exception:
            logger.exception("[PostgresToolApprovalStore] Failed to persist approval audit")


def init_postgres_pool_and_saver(
    database_url: str,
) -> tuple[ConnectionPool, ThreadPoolPostgresSaver]:
    pool = ConnectionPool(
        conninfo=database_url,
        min_size=1,
        max_size=10,
        kwargs={"autocommit": True, "prepare_threshold": 0, "row_factory": dict_row},
        open=True,
    )
    with pool.connection() as conn, conn.cursor() as cur:
        cur.execute(_SCHEMA_SQL)

    saver = ThreadPoolPostgresSaver(pool)  # type: ignore[arg-type]
    saver.setup()
    return pool, saver

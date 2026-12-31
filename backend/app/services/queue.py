"""Async per-conversation task queue with epoch cancellation."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Awaitable, Callable

logger = logging.getLogger(__name__)


class AbortToken:
    """Lightweight cancellation token shared with queued conversation tasks."""

    def __init__(self, epoch: int) -> None:
        self.epoch = epoch
        self._aborted = False

    @property
    def aborted(self) -> bool:
        return self._aborted

    def abort(self) -> None:
        self._aborted = True


TaskFn = Callable[[AbortToken], Awaitable[None]]


class ConversationQueue:
    """Serializes tasks per conversation and cancels in-flight turns when a new message arrives."""

    def __init__(self) -> None:
        self._locks: dict[str, asyncio.Lock] = {}
        self._active_tokens: dict[str, AbortToken] = {}
        self._active_tasks: dict[str, asyncio.Task[None]] = {}
        self._epochs: dict[str, int] = {}

    def get_epoch(self, conversation_id: str) -> int:
        return self._epochs.get(conversation_id, 0)

    def abort_active_execution(self, conversation_id: str) -> int:
        token = self._active_tokens.pop(conversation_id, None)
        if token is not None:
            logger.info(
                "[ConversationQueue] Aborting active execution for %s (epoch=%d)",
                conversation_id,
                token.epoch,
            )
            token.abort()

        active_task = self._active_tasks.pop(conversation_id, None)
        if active_task is not None and not active_task.done():
            active_task.cancel()

        next_epoch = self._epochs.get(conversation_id, 0) + 1
        self._epochs[conversation_id] = next_epoch
        return next_epoch

    async def enqueue(
        self,
        conversation_id: str,
        task_fn: TaskFn,
        epoch: int | None = None,
    ) -> None:
        task_epoch = epoch if epoch is not None else self.get_epoch(conversation_id)
        lock = self._locks.setdefault(conversation_id, asyncio.Lock())

        async with lock:
            latest_epoch = self.get_epoch(conversation_id)
            if task_epoch < latest_epoch:
                logger.info(
                    "[ConversationQueue] Skipping stale task in %s (epoch %d < %d)",
                    conversation_id,
                    task_epoch,
                    latest_epoch,
                )
                return

            token = AbortToken(task_epoch)
            self._active_tokens[conversation_id] = token
            inner_task = asyncio.create_task(task_fn(token))
            self._active_tasks[conversation_id] = inner_task

            try:
                await inner_task
            except asyncio.CancelledError:
                logger.info(
                    "[ConversationQueue] Cancelled active task for %s", conversation_id
                )
            except Exception:
                logger.exception(
                    "[ConversationQueue] Unhandled error in task for %s",
                    conversation_id,
                )
            finally:
                if self._active_tokens.get(conversation_id) is token:
                    self._active_tokens.pop(conversation_id, None)
                if self._active_tasks.get(conversation_id) is inner_task:
                    self._active_tasks.pop(conversation_id, None)


conversation_queue = ConversationQueue()

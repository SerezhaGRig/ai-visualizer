"""WebSocket event handlers for the @your-org/agent-chat protocol."""

from __future__ import annotations

import json
import logging
import time
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket
from langchain_core.messages import HumanMessage, ToolMessage

from app.graph import agent_graph, latest_dom_states
from app.models import (
    ChatMessage,
    ConfirmationAction,
    ConfirmationActions,
    ConfirmationCardComponent,
)

logger = logging.getLogger(__name__)

READ_ONLY_ACTIONS = frozenset({"explore_dom", "take_screenshot"})

# Minimal in-memory message store keyed by conversation_id
message_store: dict[str, list[dict[str, Any]]] = {}


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _format_action_details(pending_actions: list[dict[str, Any]]) -> str:
    lines: list[str] = []
    for action in pending_actions:
        kind = action.get("action")
        if kind == "click":
            lines.append(f"• Click on '{action.get('selector')}'")
        elif kind == "fill":
            lines.append(f"• Type '{action.get('text')}' into '{action.get('selector')}'")
        elif kind == "navigate":
            lines.append(f"• Navigate to {action.get('url')}")
        elif kind == "scroll":
            lines.append(f"• Scroll {action.get('direction')}")
        elif kind == "select":
            lines.append(f"• Select '{action.get('value')}' in '{action.get('selector')}'")
        else:
            lines.append(f"• {kind}")
    return "\n".join(lines)


def _find_last_stage_tool_call_id(messages: list[Any]) -> str:
    for msg in reversed(messages):
        tool_calls = getattr(msg, "tool_calls", None) or []
        for call in tool_calls:
            if call.get("name") == "stage_browser_actions" and call.get("id"):
                return str(call["id"])
    return "unknown"


async def _send_status(ws: WebSocket, status: str, detail: str | None = None) -> None:
    payload: dict[str, Any] = {"status": status}
    if detail is not None:
        payload["detail"] = detail
    await ws.send_json({"type": "agent.status", "payload": payload})


async def _emit_pending_actions(
    ws: WebSocket,
    conversation_id: str,
    config: dict[str, Any],
    current_state: dict[str, Any],
    card_id: str,
    graph: Any,
) -> bool:
    """Emit either auto-executed read-only actions or a confirmation card.

    Returns True when the browser is now executing actions (keep status as
    `running_browser`), or False when waiting for user approval (caller emits `idle`).
    """
    pending_actions: list[dict[str, Any]] = current_state.get("pending_browser_actions") or []
    ai_msg_id = str(uuid.uuid4())
    is_read_only = bool(pending_actions) and all(
        a.get("action") in READ_ONLY_ACTIONS for a in pending_actions
    )

    if is_read_only:
        ai_msg = ChatMessage(
            id=ai_msg_id,
            role="assistant",
            content=current_state.get("final_response") or "Observing the page...",
            created_at=_utc_now_iso(),
            browser_actions=pending_actions,
        ).to_payload()
        message_store.setdefault(conversation_id, []).append(ai_msg)

        await ws.send_json({"type": "message.created", "payload": ai_msg})
        await _send_status(ws, "running_browser")
        await graph.aupdate_state(
            config, {"requires_human_approval": False}, as_node="human_approval"
        )
        return True

    card = ConfirmationCardComponent(
        id=card_id,
        title="Approve Browser Actions?",
        description=(
            "The agent wants to execute the following actions:\n\n"
            f"{_format_action_details(pending_actions)}"
        ),
        status="pending",
        actions=ConfirmationActions(
            confirm=ConfirmationAction(label="Approve", action_id="approve_actions"),
            cancel=ConfirmationAction(label="Cancel", action_id="cancel_actions"),
        ),
    )

    ai_msg = ChatMessage(
        id=ai_msg_id,
        role="assistant",
        content=current_state.get("final_response")
        or "I need your approval to execute some actions in the browser.",
        created_at=_utc_now_iso(),
        interactive_components=[card],
    ).to_payload()
    message_store.setdefault(conversation_id, []).append(ai_msg)

    await ws.send_json({"type": "message.created", "payload": ai_msg})
    return False


async def handle_client_event(
    ws: WebSocket, event: dict[str, Any], graph: Any = None
) -> None:
    """Dispatch an incoming WebSocket event from AgentChat."""
    active_graph = graph if graph is not None else agent_graph
    event_type = event.get("type")
    payload = event.get("payload") or {}

    if event_type == "conversation.join":
        conversation_id = payload.get("conversation_id")
        if conversation_id:
            message_store.setdefault(conversation_id, [])
    elif event_type == "chat.send":
        await handle_chat_send(ws, payload, active_graph)
    elif event_type == "interaction.submit":
        await handle_interaction_submit(ws, payload, active_graph)
    elif event_type == "action.result":
        await handle_action_result(ws, payload, active_graph)
    elif event_type == "page.observed":
        await handle_page_observed(payload)
    else:
        logger.warning("Unknown WebSocket event type: %r", event_type)


async def handle_chat_send(
    ws: WebSocket, payload: dict[str, Any], graph: Any
) -> None:
    conversation_id = payload["conversation_id"]
    text = payload["text"]
    config = {"configurable": {"thread_id": conversation_id}}

    user_msg = ChatMessage(
        id=str(uuid.uuid4()),
        role="user",
        content=text,
        created_at=_utc_now_iso(),
    ).to_payload()
    message_store.setdefault(conversation_id, []).append(user_msg)

    # Do NOT echo the user message back — useChatSession applies an optimistic update.
    await _send_status(ws, "typing")

    try:
        current_state: dict[str, Any] = {}
        async for state in graph.astream(
            {"messages": [HumanMessage(content=text)]},
            config,
            stream_mode="values",
        ):
            current_state = state

        state_snapshot = await graph.aget_state(config)
        next_nodes = state_snapshot.next or ()

        if "human_approval" in next_nodes:
            running_browser = await _emit_pending_actions(
                ws,
                conversation_id,
                config,
                current_state,
                card_id=f"confirm-card-{int(time.time() * 1000)}",
                graph=graph,
            )
            if running_browser:
                return
        else:
            final_response = current_state.get("final_response") or ""
            if final_response.strip():
                ai_msg = ChatMessage(
                    id=str(uuid.uuid4()),
                    role="assistant",
                    content=final_response,
                    created_at=_utc_now_iso(),
                ).to_payload()
                message_store.setdefault(conversation_id, []).append(ai_msg)
                await ws.send_json({"type": "message.created", "payload": ai_msg})
    except Exception as exc:
        logger.exception("Error handling chat.send")
        error_msg = ChatMessage(
            id=str(uuid.uuid4()),
            role="assistant",
            content=f"An error occurred while reasoning: {exc}",
            created_at=_utc_now_iso(),
        ).to_payload()
        message_store.setdefault(conversation_id, []).append(error_msg)
        await ws.send_json({"type": "message.created", "payload": error_msg})

    await _send_status(ws, "idle")


async def handle_interaction_submit(
    ws: WebSocket, payload: dict[str, Any], graph: Any
) -> None:
    conversation_id = payload["conversation_id"]
    message_id = payload["message_id"]
    component_id = payload["component_id"]
    action_id = payload["action_id"]
    config = {"configurable": {"thread_id": conversation_id}}

    messages = message_store.get(conversation_id) or []
    msg_index = next(
        (i for i, m in enumerate(messages) if m.get("id") == message_id), None
    )
    if msg_index is None:
        logger.warning(
            "Message %s not found in conversation %s", message_id, conversation_id
        )
        return

    ai_msg = messages[msg_index]

    if action_id == "approve_actions":
        updated_card = ConfirmationCardComponent(
            id=component_id,
            title="Approve Browser Actions?",
            status="confirmed",
            actions=ConfirmationActions(
                confirm=ConfirmationAction(label="Approved", action_id="approve_actions"),
                cancel=ConfirmationAction(label="Cancel", action_id="cancel_actions"),
            ),
        ).model_dump(exclude_none=True)

        state_snapshot = await graph.aget_state(config)
        pending_actions = (state_snapshot.values or {}).get(
            "pending_browser_actions"
        ) or []

        messages[msg_index] = {
            **ai_msg,
            "interactive_components": [updated_card],
            "browser_actions": pending_actions,
        }

        await ws.send_json(
            {
                "type": "message.updated",
                "payload": {
                    "id": message_id,
                    "interactive_components": [updated_card],
                    "browser_actions": pending_actions,
                },
            }
        )
        await _send_status(ws, "running_browser")
        await graph.aupdate_state(
            config, {"requires_human_approval": False}, as_node="human_approval"
        )
        # Wait for the frontend to execute actions via MCP/DOM and send `action.result`.

    elif action_id == "cancel_actions":
        updated_card = ConfirmationCardComponent(
            id=component_id,
            title="Approve Browser Actions?",
            status="cancelled",
            actions=ConfirmationActions(
                confirm=ConfirmationAction(label="Approve", action_id="approve_actions"),
                cancel=ConfirmationAction(label="Cancelled", action_id="cancel_actions"),
            ),
        ).model_dump(exclude_none=True)

        messages[msg_index] = {
            **ai_msg,
            "interactive_components": [updated_card],
        }

        await ws.send_json(
            {
                "type": "message.updated",
                "payload": {
                    "id": message_id,
                    "interactive_components": [updated_card],
                },
            }
        )

        # Resolve the pending tool call cleanly so subsequent turns remain valid
        # across strict tool-calling LLM providers (no dangling tool_call_id).
        state_snapshot = await graph.aget_state(config)
        tool_call_id = _find_last_stage_tool_call_id(
            (state_snapshot.values or {}).get("messages") or []
        )
        cancel_tool_msg = ToolMessage(
            content=json.dumps(
                {
                    "status": "cancelled",
                    "message": "The user cancelled the staged browser actions.",
                }
            ),
            tool_call_id=tool_call_id,
            name="stage_browser_actions",
        )
        await graph.aupdate_state(
            config,
            {
                "messages": [cancel_tool_msg],
                "requires_human_approval": False,
                "pending_browser_actions": [],
            },
            as_node="agent",
        )
        await _send_status(ws, "idle")


async def handle_action_result(
    ws: WebSocket, payload: dict[str, Any], graph: Any
) -> None:
    conversation_id = payload["conversation_id"]
    results = payload.get("results")
    config = {"configurable": {"thread_id": conversation_id}}

    state_snapshot = await graph.aget_state(config)
    tool_call_id = _find_last_stage_tool_call_id(
        (state_snapshot.values or {}).get("messages") or []
    )
    tool_msg = ToolMessage(
        content=json.dumps(results),
        tool_call_id=tool_call_id,
        name="stage_browser_actions",
    )

    try:
        logger.info(
            "[handle_action_result] Received result for tool_call_id=%s", tool_call_id
        )
        await graph.aupdate_state(
            config,
            {"messages": [tool_msg], "pending_browser_actions": []},
            as_node="human_approval",
        )
        await _send_status(ws, "typing")

        current_state: dict[str, Any] = {}
        next_nodes: tuple[str, ...] = ()
        max_retries = 2

        for attempt in range(max_retries + 1):
            graph_input = (
                None
                if attempt == 0
                else {
                    "messages": [
                        HumanMessage(
                            content=(
                                "Please proceed with the next action or provide a "
                                "response based on the observation."
                            )
                        )
                    ]
                }
            )
            async for state in graph.astream(
                graph_input, config, stream_mode="values"
            ):
                current_state = state

            new_snapshot = await graph.aget_state(config)
            next_nodes = new_snapshot.next or ()

            final_text = current_state.get("final_response") or ""
            if "human_approval" in next_nodes or final_text.strip():
                break

            logger.info(
                "[handle_action_result] Empty response detected. Retrying (%d/%d)",
                attempt + 1,
                max_retries,
            )

        if "human_approval" in next_nodes:
            running_browser = await _emit_pending_actions(
                ws,
                conversation_id,
                config,
                current_state,
                card_id=f"confirm-card-{int(time.time() * 1000)}",
                graph=graph,
            )
            if running_browser:
                return
        else:
            final_response = current_state.get("final_response") or ""
            if final_response.strip():
                ai_msg = ChatMessage(
                    id=str(uuid.uuid4()),
                    role="assistant",
                    content=final_response,
                    created_at=_utc_now_iso(),
                ).to_payload()
                message_store.setdefault(conversation_id, []).append(ai_msg)
                await ws.send_json({"type": "message.created", "payload": ai_msg})
    except Exception as exc:
        logger.exception("Error resuming graph")
        error_msg = ChatMessage(
            id=str(uuid.uuid4()),
            role="assistant",
            content=f"An error occurred while reasoning: {exc}",
            created_at=_utc_now_iso(),
        ).to_payload()
        message_store.setdefault(conversation_id, []).append(error_msg)
        await ws.send_json({"type": "message.created", "payload": error_msg})

    await _send_status(ws, "idle")


async def handle_page_observed(payload: dict[str, Any]) -> None:
    conversation_id = payload.get("conversation_id")
    elements = payload.get("elements") or []
    if not conversation_id:
        return

    lines: list[str] = []
    for el in elements:
        if not isinstance(el, dict):
            continue
        tag = el.get("tag", "")
        el_id = el.get("id")
        text = el.get("text", "")
        id_attr = f' id="{el_id}"' if el_id else ""
        lines.append(f"<{tag}{id_attr}>{text}</{tag}>")
    latest_dom_states[conversation_id] = "\n".join(lines)

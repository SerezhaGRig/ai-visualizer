"""Frontend WebSocket response builder for MCP queries, HITL confirmation cards, and toasts."""

from __future__ import annotations

import time
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import WebSocket

from app.chatbot.dom_formatter import find_element_label
from app.chatbot.state import extract_text, latest_dom_states
from app.models import (
    ChatMessage,
    ConfirmationAction,
    ConfirmationActions,
    ConfirmationCardComponent,
    SelectableActionItem,
    ToastComponent,
)
from app.storage import get_storage


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


async def send_message_created(ws: WebSocket, message: dict[str, Any]) -> None:
    await ws.send_json({"type": "message.created", "payload": message})


async def send_message_updated(ws: WebSocket, patch: dict[str, Any]) -> None:
    await ws.send_json({"type": "message.updated", "payload": patch})


async def send_agent_status(
    ws: WebSocket, status: str, detail: str | None = None
) -> None:
    payload: dict[str, Any] = {"status": status}
    if detail is not None:
        payload["detail"] = detail
    await ws.send_json({"type": "agent.status", "payload": payload})


async def send_tools_execute(
    ws: WebSocket,
    conversation_id: str,
    message_id: str,
    requests: list[dict[str, Any]],
) -> None:
    await ws.send_json(
        {
            "type": "tools.execute",
            "payload": {
                "conversation_id": conversation_id,
                "message_id": message_id,
                "requests": requests,
            },
        }
    )


async def send_tools_list_request(ws: WebSocket, conversation_id: str) -> None:
    await ws.send_json(
        {
            "type": "tools.list_request",
            "payload": {"conversation_id": conversation_id},
        }
    )


def _describe_browser_interaction(
    args: dict[str, Any], current_dom_text: str
) -> str:
    action = str(args.get("action") or "")
    selector = args.get("selector")
    raw_label = find_element_label(selector, current_dom_text)
    target_desc = (
        f'"{raw_label}"'
        if raw_label
        else (f"'{selector}'" if selector else "element")
    )
    reason = args.get("reason")
    reason_suffix = f" ({reason})" if reason else ""

    if action == "click":
        return f"Click {target_desc}{reason_suffix}"
    if action == "hover":
        return f"Hover over {target_desc}{reason_suffix}"
    if action == "drag_slider":
        return f"Drag slider {target_desc} to '{args.get('value')}'{reason_suffix}"
    if action == "show_callout_bubble":
        return f"Show callout '{args.get('text')}' on {target_desc}{reason_suffix}"
    if action == "spotlight_element":
        return f"Highlight {target_desc}{reason_suffix}"
    if action == "fill":
        return f"Type '{args.get('text')}' into {target_desc}{reason_suffix}"
    if action == "select":
        return f"Select '{args.get('value')}' in {target_desc}{reason_suffix}"
    if action == "navigate":
        return f"Navigate to {args.get('url')}{reason_suffix}"
    if action == "scroll":
        target = (
            f"to {args['scroll_to']}"
            if args.get("scroll_to")
            else (args.get("direction") or "down")
        )
        return f"Scroll {target}: {reason}" if reason else f"Scroll {target}"
    if action == "agent_action":
        return f"Execute action '{args.get('agent_action')}'{reason_suffix}"
    return f"{action} {target_desc}{reason_suffix}"


async def build_frontend_response(
    ws: WebSocket,
    conversation_id: str,
    current_state: dict[str, Any] | None,
    config: dict[str, Any],
    graph: Any,
) -> bool:
    """Emit either `tools.execute` (read-only), a confirmation card, or final reply.

    Returns True when the client is actively executing read-only tools (status stays
    `running_tools`), or False when the turn has paused/ended (`idle` may be sent).
    """
    state_snapshot = await graph.aget_state(config)
    effective_state: dict[str, Any] = dict(
        state_snapshot.values or current_state or {}
    )
    next_nodes = state_snapshot.next or ()

    if "client_execution" in next_nodes:
        pending_tool_calls: list[dict[str, Any]] = (
            effective_state.get("pending_tool_calls") or []
        )
        if pending_tool_calls:
            return await _handle_pending_tool_calls(
                ws=ws,
                conversation_id=conversation_id,
                current_state=effective_state,
                pending_tool_calls=pending_tool_calls,
                ai_msg_id=str(uuid.uuid4()),
                config=config,
                graph=graph,
            )

    await _handle_final_response(ws, conversation_id, effective_state)
    return False


async def _handle_pending_tool_calls(
    ws: WebSocket,
    conversation_id: str,
    current_state: dict[str, Any],
    pending_tool_calls: list[dict[str, Any]],
    ai_msg_id: str,
    config: dict[str, Any],
    graph: Any,
) -> bool:
    query_requests = [
        tc
        for tc in pending_tool_calls
        if (tc.get("params") or {}).get("name") == "observe_page"
    ]
    interaction_requests = [
        tc
        for tc in pending_tool_calls
        if (tc.get("params") or {}).get("name") == "interact_with_page"
    ]

    storage = get_storage()

    if query_requests and not interaction_requests:
        ai_msg = ChatMessage(
            id=ai_msg_id,
            role="assistant",
            content=current_state.get("final_response") or "Observing the page...",
            created_at=utc_now_iso(),
            tool_requests=query_requests,
        ).to_payload()

        await storage.messages.add_message(conversation_id, ai_msg)
        await send_message_created(ws, ai_msg)
        await send_agent_status(ws, "running_tools")
        await send_tools_execute(ws, conversation_id, ai_msg_id, query_requests)
        await graph.aupdate_state(
            config,
            {"client_execution_required": False},
            as_node="client_execution",
        )
        return True

    if interaction_requests:
        current_dom_text = (
            current_state.get("latest_dom_state")
            or latest_dom_states.get(conversation_id)
            or ""
        )
        action_items = [
            SelectableActionItem(
                id=f"action-{idx}",
                description=_describe_browser_interaction(
                    (tc.get("params") or {}).get("arguments") or {},
                    current_dom_text,
                ),
                selected=True,
            )
            for idx, tc in enumerate(interaction_requests)
        ]

        card = ConfirmationCardComponent(
            id=f"confirm-card-{int(time.time() * 1000)}",
            title="Approve Browser Actions?",
            items=action_items,
            selection_mode="none" if len(action_items) == 1 else "multiple",
            status="pending",
            actions=ConfirmationActions(
                confirm=ConfirmationAction(
                    label="Approve", action_id="approve_actions"
                ),
                cancel=ConfirmationAction(
                    label="Cancel", action_id="cancel_actions"
                ),
            ),
        ).model_dump(exclude_none=True)

        ai_msg = ChatMessage(
            id=ai_msg_id,
            role="assistant",
            content=current_state.get("final_response")
            or "I need your approval to execute some actions in the browser.",
            created_at=utc_now_iso(),
            interactive_components=[card],
            tool_requests=interaction_requests,
        ).to_payload()

        await storage.messages.add_message(conversation_id, ai_msg)
        await send_message_created(ws, ai_msg)

    return False


async def _handle_final_response(
    ws: WebSocket,
    conversation_id: str,
    current_state: dict[str, Any],
) -> None:
    storage = get_storage()
    final_response = extract_text(current_state.get("final_response"))

    if final_response.strip():
        messages = current_state.get("messages") or []
        # Attach "Action completed" toast if a ToolMessage preceded the final AI reply
        had_tool_message = any(
            getattr(m, "type", None) == "tool"
            for m in messages[-3:]
        )
        components: list[dict[str, Any]] | None = None
        if had_tool_message:
            toast = ToastComponent(
                id=f"toast-{uuid.uuid4()}",
                message="Action completed",
            ).model_dump(exclude_none=True)
            components = [toast]

        ai_msg = ChatMessage(
            id=str(uuid.uuid4()),
            role="assistant",
            content=final_response,
            created_at=utc_now_iso(),
            interactive_components=components,
        ).to_payload()
        await storage.messages.add_message(conversation_id, ai_msg)
        await send_message_created(ws, ai_msg)
    else:
        fallback = ChatMessage(
            id=str(uuid.uuid4()),
            role="assistant",
            content=(
                "I'm sorry, I couldn't process that or I ran into an unexpected "
                "issue. Could you please clarify or try again?"
            ),
            created_at=utc_now_iso(),
        ).to_payload()
        await storage.messages.add_message(conversation_id, fallback)
        await send_message_created(ws, fallback)

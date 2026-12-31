"""WebSocket Gateway & MCP event handlers matching @sg-org/agent-chat."""

from __future__ import annotations

import json
import logging
import uuid
from typing import Any

from fastapi import WebSocket
from langchain_core.messages import HumanMessage, ToolMessage

from app.chatbot.dom_formatter import format_dom_state
from app.chatbot.graph import get_agent_graph
from app.chatbot.response_builder import (
    build_frontend_response,
    send_agent_status,
    send_message_created,
    send_message_updated,
    send_tools_execute,
    send_tools_list_request,
    utc_now_iso,
)
from app.chatbot.state import (
    conversation_bot_map,
    data_sources_store,
    dom_tools_store,
    latest_dom_states,
    system_prompts,
)
from app.models import (
    ChatMessage,
    ConfirmationAction,
    ConfirmationActions,
    ConfirmationCardComponent,
    SelectableActionItem,
)
from app.services.bot_config import BotConfigService
from app.services.queue import AbortToken, conversation_queue
from app.storage import get_storage

logger = logging.getLogger(__name__)


def _friendly_error_message(exc: Exception) -> str:
    msg = str(exc).lower()
    if "timeout" in msg or "deadline" in msg:
        return "The AI model took too long to respond. Please try again."
    if "database" in msg or "relation" in msg or "psycopg" in msg:
        return "We encountered a database error while processing your request."
    if "api key not valid" in msg or "403" in msg or "401" in msg:
        return "Authentication failed with the AI service. Please check your API key."
    if "429" in msg or "quota" in msg or "overloaded" in msg:
        return "The AI service is currently overloaded or out of quota. Please try again later."
    return "An internal error occurred. Please try again."


async def handle_client_event(
    ws: WebSocket, event: dict[str, Any], graph: Any = None
) -> None:
    event_type = event.get("type")
    payload = event.get("payload") or {}
    active_graph = graph if graph is not None else get_agent_graph()

    if event_type == "conversation.join":
        await handle_conversation_join(ws, payload)
    elif event_type == "settings.update":
        await handle_settings_update(payload)
    elif event_type == "chat.send":
        await handle_chat_send(ws, payload, active_graph)
    elif event_type == "interaction.submit":
        await handle_interaction_submit(ws, payload, active_graph)
    elif event_type == "tools.response":
        await handle_tool_response(ws, payload, active_graph)
    elif event_type == "tools.list_response":
        handle_tool_list_response(payload)
    elif event_type == "page.observed":
        handle_page_observed(payload)
    else:
        logger.warning("[ws] Unknown client event type: %r", event_type)


async def handle_conversation_join(ws: WebSocket, payload: dict[str, Any]) -> None:
    conversation_id = payload.get("conversation_id")
    if not conversation_id:
        return

    storage = get_storage()
    await storage.messages.ensure_conversation(conversation_id)

    bot_config: dict[str, Any] | None = None
    bot_id = payload.get("bot_id")
    if bot_id:
        conversation_bot_map[conversation_id] = bot_id
        bot_config = await BotConfigService.get_config_by_id(bot_id)
        if bot_config:
            if bot_config.get("dataSources"):
                data_sources_store[conversation_id] = list(bot_config["dataSources"])
            else:
                data_sources_store.pop(conversation_id, None)

            if bot_config.get("systemPrompt"):
                system_prompts[conversation_id] = str(bot_config["systemPrompt"])
            else:
                system_prompts.pop(conversation_id, None)

            if bot_config.get("capabilities") is not None:
                allowed = list(bot_config["capabilities"])
                client_caps = payload.get("capabilities")
                effective = (
                    [c for c in client_caps if c in allowed]
                    if isinstance(client_caps, list)
                    else allowed
                )
                await storage.messages.set_capabilities(conversation_id, effective)

    if payload.get("capabilities") is not None and (
        not bot_config or bot_config.get("capabilities") is None
    ):
        await storage.messages.set_capabilities(
            conversation_id, list(payload["capabilities"])
        )

    # Request client's MCP tool definitions for dynamic binding
    await send_tools_list_request(ws, conversation_id)


async def handle_settings_update(payload: dict[str, Any]) -> None:
    conversation_id = payload.get("conversation_id")
    capabilities = payload.get("capabilities")
    if not conversation_id or not isinstance(capabilities, list):
        return

    bot_id = conversation_bot_map.get(conversation_id)
    bot_config = await BotConfigService.get_config_by_id(bot_id) if bot_id else None

    if bot_config and bot_config.get("capabilities") is not None:
        allowed = set(bot_config["capabilities"])
        restricted = [c for c in capabilities if c in allowed]
        await get_storage().messages.set_capabilities(conversation_id, restricted)
    else:
        await get_storage().messages.set_capabilities(conversation_id, capabilities)


async def handle_chat_send(
    ws: WebSocket, payload: dict[str, Any], graph: Any
) -> None:
    conversation_id = payload["conversation_id"]
    text = payload["text"]
    config = {"configurable": {"thread_id": conversation_id}}
    storage = get_storage()

    new_epoch = conversation_queue.abort_active_execution(conversation_id)

    user_msg = ChatMessage(
        id=str(uuid.uuid4()),
        role="user",
        content=text,
        created_at=utc_now_iso(),
    ).to_payload()
    await storage.messages.add_message(conversation_id, user_msg)
    await send_agent_status(ws, "typing")

    async def _run(token: AbortToken) -> None:
        if token.aborted:
            return
        await send_agent_status(ws, "typing")
        running_client_tools = False

        try:
            state_snapshot = await graph.aget_state(config)
            state_values = state_snapshot.values or {}
            messages = state_values.get("messages") or []
            last_msg = messages[-1] if messages else None
            last_tool_calls = getattr(last_msg, "tool_calls", None) or []

            # Auto-cancel any pending interrupted tool calls when user sends a new message
            if last_tool_calls and (
                "client_execution" in (state_snapshot.next or ())
                or bool(state_values.get("pending_tool_calls"))
            ):
                cancel_msgs = [
                    ToolMessage(
                        content=json.dumps(
                            [
                                {
                                    "status": "error",
                                    "message": "Cancelled by new user request",
                                }
                            ]
                        ),
                        tool_call_id=str(tc.get("id") or "unknown"),
                        name=str(tc.get("name") or "tool"),
                    )
                    for tc in last_tool_calls
                ]
                await graph.aupdate_state(
                    config,
                    {
                        "messages": cancel_msgs,
                        "client_execution_required": False,
                        "pending_tool_calls": [],
                    },
                    as_node="client_execution",
                )

            # Visually hide stale pending confirmation cards / auto-query messages
            db_msgs = await storage.messages.get_messages(conversation_id)
            for m in db_msgs:
                if m.get("role") != "assistant" or m.get("isHidden"):
                    continue
                comps = m.get("interactive_components") or []
                has_pending_card = any(
                    c.get("type") == "confirmation_card"
                    and c.get("status") == "pending"
                    for c in comps
                )
                if has_pending_card:
                    patched = {
                        **m,
                        "isHidden": True,
                        "interactive_components": None,
                    }
                    await storage.messages.update_message(conversation_id, patched)
                    await send_message_updated(
                        ws, {"id": m["id"], "isHidden": True, "interactive_components": []}
                    )
                elif m.get("tool_requests") and m.get("created_at", "") <= user_msg["created_at"]:
                    patched = {**m, "isHidden": True}
                    await storage.messages.update_message(conversation_id, patched)
                    await send_message_updated(ws, {"id": m["id"], "isHidden": True})

            if token.aborted:
                return

            current_state: dict[str, Any] = {}
            async for state in graph.astream(
                {"messages": [HumanMessage(content=text)]},
                config,
                stream_mode="values",
            ):
                if token.aborted:
                    return
                current_state = state

            if token.aborted:
                return

            running_client_tools = await build_frontend_response(
                ws, conversation_id, current_state, config, graph
            )
        except Exception as exc:
            if token.aborted:
                return
            logger.exception("[handle_chat_send] Error processing chat for %s", conversation_id)
            err_msg = ChatMessage(
                id=str(uuid.uuid4()),
                role="assistant",
                content=_friendly_error_message(exc),
                created_at=utc_now_iso(),
            ).to_payload()
            await storage.messages.add_message(conversation_id, err_msg)
            await send_message_created(ws, err_msg)
        finally:
            if not token.aborted and not running_client_tools:
                await send_agent_status(ws, "idle")

    await conversation_queue.enqueue(conversation_id, _run, new_epoch)


async def handle_interaction_submit(
    ws: WebSocket, payload: dict[str, Any], graph: Any
) -> None:
    conversation_id = payload["conversation_id"]
    message_id = payload["message_id"]
    component_id = payload["component_id"]
    action_id = payload["action_id"]
    selected_items: list[str] | None = payload.get("selected_items")
    config = {"configurable": {"thread_id": conversation_id}}
    epoch = conversation_queue.get_epoch(conversation_id)
    storage = get_storage()

    async def _run(token: AbortToken) -> None:
        if token.aborted:
            return
        ai_msg = await storage.messages.get_message_by_id(conversation_id, message_id)
        if not ai_msg or ai_msg.get("isHidden"):
            return

        comps = ai_msg.get("interactive_components") or []
        original_card = next(
            (c for c in comps if c.get("id") == component_id), None
        )
        if (
            original_card
            and original_card.get("type") == "confirmation_card"
            and original_card.get("status") == "cancelled"
        ):
            return

        try:
            if action_id == "approve_actions" or action_id.startswith("confirm_"):
                await _approve_actions(
                    ws=ws,
                    conversation_id=conversation_id,
                    message_id=message_id,
                    component_id=component_id,
                    selected_items=selected_items,
                    ai_msg=ai_msg,
                    original_card=original_card,
                    config=config,
                    graph=graph,
                    token=token,
                )
            elif action_id == "cancel_actions" or action_id.startswith("cancel_"):
                await _cancel_actions(
                    ws=ws,
                    conversation_id=conversation_id,
                    message_id=message_id,
                    component_id=component_id,
                    ai_msg=ai_msg,
                    original_card=original_card,
                    config=config,
                    graph=graph,
                    token=token,
                )
        except Exception:
            if token.aborted:
                return
            logger.exception("[handle_interaction_submit] Failed")
            await send_agent_status(ws, "idle")

    await conversation_queue.enqueue(conversation_id, _run, epoch)


async def _approve_actions(
    ws: WebSocket,
    conversation_id: str,
    message_id: str,
    component_id: str,
    selected_items: list[str] | None,
    ai_msg: dict[str, Any],
    original_card: dict[str, Any] | None,
    config: dict[str, Any],
    graph: Any,
    token: AbortToken,
) -> None:
    storage = get_storage()
    raw_items = (original_card or {}).get("items") or []
    updated_items = [
        SelectableActionItem(
            id=item["id"],
            description=item["description"],
            selected=(
                item["id"] in selected_items
                if selected_items is not None
                else item.get("selected", True)
            ),
        )
        for item in raw_items
    ] or None

    updated_card = ConfirmationCardComponent(
        id=component_id,
        title=(original_card or {}).get("title") or "Approve Browser Actions?",
        description=(original_card or {}).get("description"),
        items=updated_items,
        selection_mode=(original_card or {}).get("selection_mode"),
        status="confirmed",
        actions=ConfirmationActions(
            confirm=ConfirmationAction(label="Approved", action_id="approve_actions"),
            cancel=ConfirmationAction(label="Cancel", action_id="cancel_actions"),
        ),
    ).model_dump(exclude_none=True)

    all_requests: list[dict[str, Any]] = list(ai_msg.get("tool_requests") or [])
    approved_requests = all_requests
    if raw_items and selected_items is not None:
        approved_requests = [
            req
            for idx, req in enumerate(all_requests)
            if f"action-{idx}" in selected_items
        ]

    updated_msg = {**ai_msg, "interactive_components": [updated_card]}
    await storage.messages.update_message(conversation_id, updated_msg)
    await storage.tool_approvals.record_approval(
        {
            "id": str(uuid.uuid4()),
            "conversation_id": conversation_id,
            "message_id": message_id,
            "component_id": component_id,
            "action_id": "approve_actions",
            "status": "confirmed",
            "selected_items": selected_items,
            "tool_requests": approved_requests,
        }
    )

    await send_message_updated(
        ws, {"id": message_id, "interactive_components": [updated_card]}
    )

    if approved_requests:
        await send_agent_status(ws, "running_tools")
        await send_tools_execute(ws, conversation_id, message_id, approved_requests)
        await graph.aupdate_state(
            config,
            {"client_execution_required": False, "pending_tool_calls": []},
            as_node="client_execution",
        )
    else:
        await _inject_cancellation_and_resume(
            ws,
            conversation_id,
            config,
            graph,
            "All actions were unchecked by the user.",
            token,
        )


async def _cancel_actions(
    ws: WebSocket,
    conversation_id: str,
    message_id: str,
    component_id: str,
    ai_msg: dict[str, Any],
    original_card: dict[str, Any] | None,
    config: dict[str, Any],
    graph: Any,
    token: AbortToken,
) -> None:
    storage = get_storage()
    raw_items = (original_card or {}).get("items") or []
    items_models = [
        SelectableActionItem(
            id=item["id"],
            description=item["description"],
            selected=item.get("selected", True),
        )
        for item in raw_items
    ] or None

    updated_card = ConfirmationCardComponent(
        id=component_id,
        title=(original_card or {}).get("title") or "Approve Browser Actions?",
        description=(original_card or {}).get("description"),
        items=items_models,
        selection_mode=(original_card or {}).get("selection_mode"),
        status="cancelled",
        actions=ConfirmationActions(
            confirm=ConfirmationAction(label="Approve", action_id="approve_actions"),
            cancel=ConfirmationAction(label="Cancelled", action_id="cancel_actions"),
        ),
    ).model_dump(exclude_none=True)

    updated_msg = {**ai_msg, "interactive_components": [updated_card]}
    await storage.messages.update_message(conversation_id, updated_msg)
    await storage.tool_approvals.record_approval(
        {
            "id": str(uuid.uuid4()),
            "conversation_id": conversation_id,
            "message_id": message_id,
            "component_id": component_id,
            "action_id": "cancel_actions",
            "status": "cancelled",
            "selected_items": None,
            "tool_requests": ai_msg.get("tool_requests"),
        }
    )

    await send_message_updated(
        ws, {"id": message_id, "interactive_components": [updated_card]}
    )
    await _inject_cancellation_and_resume(
        ws, conversation_id, config, graph, "Cancelled by user", token
    )


async def _inject_cancellation_and_resume(
    ws: WebSocket,
    conversation_id: str,
    config: dict[str, Any],
    graph: Any,
    reason: str,
    token: AbortToken,
) -> None:
    state_snapshot = await graph.aget_state(config)
    messages = (state_snapshot.values or {}).get("messages") or []
    last_msg = messages[-1] if messages else None
    tool_calls = getattr(last_msg, "tool_calls", None) or []

    if tool_calls:
        tool_msgs = [
            ToolMessage(
                content=json.dumps([{"status": "error", "message": reason}]),
                tool_call_id=str(tc.get("id") or "unknown"),
                name=str(tc.get("name") or "interact_with_page"),
            )
            for tc in tool_calls
        ]
        await graph.aupdate_state(
            config,
            {
                "messages": tool_msgs,
                "client_execution_required": False,
                "pending_tool_calls": [],
            },
            as_node="client_execution",
        )

    if token.aborted:
        return
    await send_agent_status(ws, "typing")

    current_state: dict[str, Any] = {}
    async for state in graph.astream(
        {
            "messages": [
                HumanMessage(
                    content=(
                        "Please proceed, acknowledging that the action was cancelled "
                        "or unapproved."
                    )
                )
            ]
        },
        config,
        stream_mode="values",
    ):
        if token.aborted:
            return
        current_state = state

    if token.aborted:
        return
    running_client_tools = await build_frontend_response(
        ws, conversation_id, current_state, config, graph
    )
    if not token.aborted and not running_client_tools:
        await send_agent_status(ws, "idle")


async def handle_tool_response(
    ws: WebSocket, payload: dict[str, Any], graph: Any
) -> None:
    conversation_id = payload["conversation_id"]
    message_id = payload.get("message_id", "")
    responses: list[dict[str, Any]] = payload.get("responses") or []
    config = {"configurable": {"thread_id": conversation_id}}
    epoch = conversation_queue.get_epoch(conversation_id)
    storage = get_storage()

    async def _run(token: AbortToken) -> None:
        if token.aborted:
            return
        running_client_tools = False

        try:
            db_msgs = await storage.messages.get_messages(conversation_id)
            msg_idx = next(
                (i for i, m in enumerate(db_msgs) if m.get("id") == message_id),
                -1,
            )
            if msg_idx != -1:
                newer_user = any(
                    m.get("role") == "user" for m in db_msgs[msg_idx + 1 :]
                )
                if newer_user:
                    logger.info(
                        "[handle_tool_response] Ignoring stale response for %s",
                        message_id,
                    )
                    return

            state_snapshot = await graph.aget_state(config)
            messages = (state_snapshot.values or {}).get("messages") or []
            last_msg = messages[-1] if messages else None
            active_tool_calls = getattr(last_msg, "tool_calls", None) or []
            if not active_tool_calls:
                return

            combined_results = [
                (
                    {
                        "id": r.get("id"),
                        "status": "error",
                        "message": (r.get("error") or {}).get("message", "Tool error"),
                    }
                    if r.get("error")
                    else {
                        "id": r.get("id"),
                        "status": "success",
                        "result": r.get("result"),
                    }
                )
                for r in responses
            ]

            tool_messages: list[ToolMessage] = []
            for idx, tc in enumerate(active_tool_calls):
                tc_id = str(tc.get("id") or "unknown")
                tc_name = str(tc.get("name") or "unknown")
                matching = next(
                    (r for r in responses if r.get("id") == tc_id),
                    responses[idx]
                    if idx < len(responses)
                    else (responses[0] if responses else None),
                )
                if matching and matching.get("error"):
                    content_str = json.dumps(
                        [
                            {
                                "status": "error",
                                "message": (matching.get("error") or {}).get(
                                    "message", "Tool error"
                                ),
                            }
                        ]
                    )
                elif matching and matching.get("result") is not None:
                    content_str = json.dumps(
                        [{"status": "success", "result": matching["result"]}]
                    )
                else:
                    content_str = json.dumps(combined_results)

                tool_messages.append(
                    ToolMessage(
                        content=content_str,
                        tool_call_id=tc_id,
                        name=tc_name,
                    )
                )

            first_tool_name = str(active_tool_calls[0].get("name") or "")
            state_update: dict[str, Any] = {
                "messages": tool_messages,
                "pending_tool_calls": [],
            }

            if first_tool_name == "observe_page" and responses:
                first_result = responses[0].get("result") or {}
                content_items = (
                    first_result.get("content")
                    if isinstance(first_result, dict)
                    else None
                )
                text_content = (
                    content_items[0].get("text")
                    if isinstance(content_items, list)
                    and content_items
                    and isinstance(content_items[0], dict)
                    else None
                )
                if text_content:
                    formatted_dom = format_dom_state(text_content)
                    latest_dom_states[conversation_id] = formatted_dom
                    state_update["latest_dom_state"] = formatted_dom
            elif first_tool_name == "interact_with_page":
                # Force fresh observe_page before further interactions
                latest_dom_states[conversation_id] = ""
                state_update["latest_dom_state"] = None

            await graph.aupdate_state(
                config, state_update, as_node="client_execution"
            )

            if token.aborted:
                return
            await send_agent_status(ws, "typing")

            current_state: dict[str, Any] = {}
            for attempt in range(3):
                if token.aborted:
                    return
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
                    if token.aborted:
                        return
                    current_state = state

                new_snapshot = await graph.aget_state(config)
                next_nodes = new_snapshot.next or ()
                final_resp = str(current_state.get("final_response") or "")
                if "client_execution" in next_nodes or final_resp.strip():
                    break

            if token.aborted:
                return
            running_client_tools = await build_frontend_response(
                ws, conversation_id, current_state, config, graph
            )
        except Exception as exc:
            if token.aborted:
                return
            logger.exception("[handle_tool_response] Error resuming graph")
            err_msg = ChatMessage(
                id=str(uuid.uuid4()),
                role="assistant",
                content=_friendly_error_message(exc),
                created_at=utc_now_iso(),
            ).to_payload()
            await storage.messages.add_message(conversation_id, err_msg)
            await send_message_created(ws, err_msg)
        finally:
            if not token.aborted and not running_client_tools:
                await send_agent_status(ws, "idle")

    await conversation_queue.enqueue(conversation_id, _run, epoch)


def handle_tool_list_response(payload: dict[str, Any]) -> None:
    conversation_id = payload.get("conversation_id")
    response = payload.get("response") or {}
    tools = (response.get("result") or {}).get("tools") or []
    if conversation_id and isinstance(tools, list):
        dom_tools_store[conversation_id] = tools
        logger.info(
            "[ws] Stored %d MCP DOM tools for conversation %s",
            len(tools),
            conversation_id,
        )


def handle_page_observed(payload: dict[str, Any]) -> None:
    conversation_id = payload.get("conversation_id")
    elements = payload.get("elements") or []
    if conversation_id and isinstance(elements, list):
        latest_dom_states[conversation_id] = format_dom_state(elements)

"""Comprehensive end-to-end tests for the Python FastAPI multi-agent backend."""

from __future__ import annotations

import json
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import MemorySaver

from app import ws_handler
from app.chatbot.external_agent import (
    clear_spec_cache,
    convert_openapi_to_external_spec,
    execute_rest_query,
)
from app.chatbot.graph import build_multi_agent_graph
from app.chatbot.state import dom_tools_store, reset_runtime_stores
from app.main import app
from app.models import RestDataSourceConfig
from app.storage import get_storage


class ScriptedBoundLLM:
    def __init__(self, responses: list[AIMessage]) -> None:
        self._responses = list(responses)
        self.calls: list[list[Any]] = []

    async def ainvoke(self, messages: list[Any], config: Any = None) -> AIMessage:
        self.calls.append(messages)
        if not self._responses:
            raise AssertionError("ScriptedBoundLLM ran out of scripted responses")
        return self._responses.pop(0)


class ScriptedLLM:
    def __init__(self, responses: list[AIMessage]) -> None:
        self.scripted = ScriptedBoundLLM(responses)
        self.bound_tools_history: list[list[Any]] = []

    def bind_tools(self, tools: list[Any]) -> ScriptedBoundLLM:
        self.bound_tools_history.append(list(tools))
        return self.scripted

    async def ainvoke(self, messages: list[Any], config: Any = None) -> AIMessage:
        return await self.scripted.ainvoke(messages, config)


def _fresh_env() -> None:
    get_storage().reset_memory()
    reset_runtime_stores()
    clear_spec_cache()


def test_health_and_bot_crud_with_admin_token(monkeypatch: pytest.MonkeyPatch) -> None:
    _fresh_env()
    monkeypatch.setenv("BOT_CONFIG_ADMIN_TOKEN", "secret-admin-123")
    client = TestClient(app)

    health = client.get("/health").json()
    assert health["status"] == "ok"
    assert health["storage_mode"] == "memory"

    # Unauthenticated list/save rejected
    assert client.get("/api/bots").status_code == 401
    assert (
        client.post("/api/bots/sales-bot", json={"name": "Sales Bot"}).status_code
        == 401
    )

    headers = {"Authorization": "Bearer secret-admin-123"}
    save_res = client.post(
        "/api/bots/sales-bot",
        headers=headers,
        json={
            "name": "Sales Assistant",
            "systemPrompt": "You help customers shop.",
            "capabilities": ["browser"],
            "dataSources": [
                {
                    "id": "catalog-api",
                    "baseUrl": "https://api.example.com",
                    "specUrl": "https://api.example.com/openapi.json",
                    "allowedMethods": ["GET"],
                }
            ],
        },
    )
    assert save_res.status_code == 200
    assert save_res.json() == {"success": True}

    # Public fetch by ID works for AgentChat widget
    bot = client.get("/api/bots/sales-bot").json()
    assert bot["name"] == "Sales Assistant"
    assert bot["capabilities"] == ["browser"]

    # Admin list & delete
    all_bots = client.get("/api/bots", headers=headers).json()
    assert {b["id"] for b in all_bots} == {"default", "sales-bot"}

    del_res = client.delete("/api/bots/sales-bot", headers=headers)
    assert del_res.status_code == 200
    assert del_res.json() == {"success": True}


def test_transcribe_endpoint() -> None:
    _fresh_env()
    client = TestClient(app)

    with patch(
        "app.main.TranscriptionService.transcribe_audio",
        new=AsyncMock(return_value={"text": "Show modern kitchens"}),
    ) as mocked:
        resp = client.post(
            "/api/transcribe",
            files={"audio": ("voice.webm", b"fake-webm-bytes", "audio/webm")},
        )

    assert resp.status_code == 200
    assert resp.json() == {"text": "Show modern kitchens"}
    mocked.assert_awaited_once_with(b"fake-webm-bytes", "audio/webm")


def test_supervisor_direct_chat_and_mcp_tool_list_handshake() -> None:
    _fresh_env()
    sup_llm = ScriptedLLM([AIMessage(content="Welcome to Luxe Interiors!")])
    br_llm = ScriptedLLM([])
    ext_llm = ScriptedLLM([])
    graph = build_multi_agent_graph(sup_llm, br_llm, ext_llm, MemorySaver())

    with patch.object(ws_handler, "get_agent_graph", return_value=graph):
        client = TestClient(app)
        with client.websocket_connect("/") as ws:
            ws.send_json(
                {
                    "type": "conversation.join",
                    "payload": {
                        "conversation_id": "conv-direct",
                        "bot_id": "default",
                        "capabilities": ["browser"],
                    },
                }
            )
            list_req = ws.receive_json()
            assert list_req == {
                "type": "tools.list_request",
                "payload": {"conversation_id": "conv-direct"},
            }

            ws.send_json(
                {
                    "type": "tools.list_response",
                    "payload": {
                        "conversation_id": "conv-direct",
                        "response": {
                            "jsonrpc": "2.0",
                            "id": "tl-1",
                            "result": {
                                "tools": [
                                    {
                                        "name": "observe_page",
                                        "description": "Observe DOM",
                                        "inputSchema": {"type": "object"},
                                    }
                                ]
                            },
                        },
                    },
                }
            )

            ws.send_json(
                {
                    "type": "chat.send",
                    "payload": {
                        "conversation_id": "conv-direct",
                        "text": "Hello!",
                    },
                }
            )

            # Receive typing(s), message.created, idle
            received: list[dict[str, Any]] = []
            while True:
                ev = ws.receive_json()
                received.append(ev)
                if ev["type"] == "agent.status" and ev["payload"]["status"] == "idle":
                    break

    assert len(dom_tools_store["conv-direct"]) == 1
    msg_events = [e for e in received if e["type"] == "message.created"]
    assert len(msg_events) == 1
    assert msg_events[0]["payload"]["content"] == "Welcome to Luxe Interiors!"

    history = client.get("/api/conversations/conv-direct/messages").json()
    assert [m["role"] for m in history] == ["user", "assistant"]


def test_browser_subagent_mcp_observe_partial_approve_and_toast() -> None:
    _fresh_env()
    sup_llm = ScriptedLLM(
        [
            # 1. Delegate initial request to browser_agent
            AIMessage(
                content="",
                tool_calls=[
                    {"name": "delegate_to_browser", "args": {}, "id": "sup-del-1"}
                ],
            ),
            # 2. After observe_page response, delegate back to browser_agent
            AIMessage(
                content="",
                tool_calls=[
                    {"name": "delegate_to_browser", "args": {}, "id": "sup-del-2"}
                ],
            ),
            # 3. After interact_with_page response, supervisor or browser confirms
            AIMessage(
                content="I filtered the catalog by Office for you.",
            ),
        ]
    )
    br_llm = ScriptedLLM(
        [
            # 1. Guardrail test: tries interact_with_page WITHOUT DOM -> intercepted!
            AIMessage(
                content="",
                tool_calls=[
                    {
                        "name": "interact_with_page",
                        "args": {
                            "actions": [
                                {"action": "click", "selector": '[data-ai-id="ai-1"]'}
                            ]
                        },
                        "id": "bad-click-0",
                    }
                ],
            ),
            # 2. Self-corrects by calling observe_page
            AIMessage(
                content="",
                tool_calls=[
                    {
                        "name": "observe_page",
                        "args": {"queries": [{"action": "explore_dom"}]},
                        "id": "obs-1",
                    }
                ],
            ),
            # 3. Proposes two actions (multi-select card) after receiving DOM
            AIMessage(
                content="",
                tool_calls=[
                    {
                        "name": "interact_with_page",
                        "args": {
                            "actions": [
                                {
                                    "action": "click",
                                    "selector": '[data-ai-id="ai-1"]',
                                    "reason": "Select Office category",
                                },
                                {
                                    "action": "click",
                                    "selector": '[data-ai-id="ai-2"]',
                                    "reason": "Reset filters",
                                },
                            ]
                        },
                        "id": "act-2",
                    }
                ],
            ),
        ]
    )
    graph = build_multi_agent_graph(sup_llm, br_llm, ScriptedLLM([]), MemorySaver())

    with patch.object(ws_handler, "get_agent_graph", return_value=graph):
        client = TestClient(app)
        with client.websocket_connect("/") as ws:
            ws.send_json(
                {
                    "type": "conversation.join",
                    "payload": {
                        "conversation_id": "conv-browser",
                        "capabilities": ["browser"],
                    },
                }
            )
            ws.receive_json()  # tools.list_request

            ws.send_json(
                {
                    "type": "chat.send",
                    "payload": {
                        "conversation_id": "conv-browser",
                        "text": "Filter by Office",
                    },
                }
            )

            # Wait until tools.execute arrives for observe_page
            tools_exec_ev = None
            while True:
                ev = ws.receive_json()
                if ev["type"] == "tools.execute":
                    tools_exec_ev = ev
                    break

            assert tools_exec_ev is not None
            obs_req = tools_exec_ev["payload"]["requests"][0]
            assert obs_req["params"]["name"] == "observe_page"

            # Client sends MCP JSON-RPC observation result
            dom_elements = [
                {
                    "tag": "button",
                    "text": "Office",
                    "selector": '[data-ai-id="ai-1"]',
                },
                {
                    "tag": "button",
                    "text": "Reset",
                    "selector": '[data-ai-id="ai-2"]',
                },
            ]
            ws.send_json(
                {
                    "type": "tools.response",
                    "payload": {
                        "conversation_id": "conv-browser",
                        "message_id": tools_exec_ev["payload"]["message_id"],
                        "responses": [
                            {
                                "jsonrpc": "2.0",
                                "id": obs_req["id"],
                                "result": {
                                    "content": [
                                        {
                                            "type": "text",
                                            "text": json.dumps(dom_elements),
                                        }
                                    ]
                                },
                            }
                        ],
                    },
                }
            )

            # Receive multi-item confirmation card
            card_msg_ev = None
            while True:
                ev = ws.receive_json()
                if ev["type"] == "message.created":
                    card_msg_ev = ev
                if ev["type"] == "agent.status" and ev["payload"]["status"] == "idle":
                    break

            assert card_msg_ev is not None
            card = card_msg_ev["payload"]["interactive_components"][0]
            assert card["type"] == "confirmation_card"
            assert card["selection_mode"] == "multiple"
            assert len(card["items"]) == 2
            assert 'Click "Office" (Select Office category)' == card["items"][0]["description"]

            # User unchecks action-1 and approves ONLY action-0!
            ws.send_json(
                {
                    "type": "interaction.submit",
                    "payload": {
                        "conversation_id": "conv-browser",
                        "message_id": card_msg_ev["payload"]["id"],
                        "component_id": card["id"],
                        "action_id": "approve_actions",
                        "selected_items": ["action-0"],
                    },
                }
            )

            exec_click_ev = None
            while True:
                ev = ws.receive_json()
                if ev["type"] == "tools.execute":
                    exec_click_ev = ev
                    break

            assert exec_click_ev is not None
            approved_reqs = exec_click_ev["payload"]["requests"]
            assert len(approved_reqs) == 1
            assert approved_reqs[0]["params"]["arguments"]["selector"] == '[data-ai-id="ai-1"]'

            # Client sends click result -> final response with "Action completed" toast
            ws.send_json(
                {
                    "type": "tools.response",
                    "payload": {
                        "conversation_id": "conv-browser",
                        "message_id": card_msg_ev["payload"]["id"],
                        "responses": [
                            {
                                "jsonrpc": "2.0",
                                "id": approved_reqs[0]["id"],
                                "result": {"content": [{"type": "text", "text": "Clicked"}]},
                            }
                        ],
                    },
                }
            )

            final_msg_ev = None
            while True:
                ev = ws.receive_json()
                if ev["type"] == "message.created":
                    final_msg_ev = ev
                if ev["type"] == "agent.status" and ev["payload"]["status"] == "idle":
                    break

            assert final_msg_ev is not None
            assert (
                final_msg_ev["payload"]["content"]
                == "I filtered the catalog by Office for you."
            )
            toast = final_msg_ev["payload"]["interactive_components"][0]
            assert toast["type"] == "toast"
            assert toast["message"] == "Action completed"

    # Approval audit record was stored
    audits = get_storage().tool_approvals.records
    assert len(audits) == 1
    assert audits[0]["status"] == "confirmed"
    assert audits[0]["selected_items"] == ["action-0"]


@pytest.mark.anyio
async def test_external_openapi_conversion_and_allowed_methods_guardrail() -> None:
    _fresh_env()
    openapi_doc = {
        "openapi": "3.0.3",
        "info": {"title": "Catalog Service", "description": "Product API"},
        "paths": {
            "/items/{id}": {
                "get": {
                    "operationId": "getItem",
                    "summary": "Fetch item by ID",
                    "parameters": [
                        {"name": "id", "in": "path", "required": True, "schema": {"type": "string"}}
                    ],
                },
                "delete": {
                    "operationId": "deleteItem",
                    "summary": "Delete item",
                },
            }
        },
    }
    spec = convert_openapi_to_external_spec("catalog", openapi_doc)
    assert spec.name == "Catalog Service"
    assert {ep.id for ep in spec.endpoints} == {"getItem", "deleteItem"}

    ds = RestDataSourceConfig(
        id="catalog",
        baseUrl="https://api.example.com",
        specUrl="https://api.example.com/openapi.json",
        allowedMethods=["GET"],
    )

    mock_spec_resp = MagicMock()
    mock_spec_resp.raise_for_status.return_value = None
    mock_spec_resp.json.return_value = openapi_doc

    mock_api_resp = MagicMock()
    mock_api_resp.status_code = 200
    mock_api_resp.json.return_value = {"id": "42", "name": "Velvet Sofa"}

    with patch("app.chatbot.external_agent.httpx.AsyncClient") as client_cls:
        instance = AsyncMock()
        instance.get.return_value = mock_spec_resp
        instance.request.return_value = mock_api_resp
        client_cls.return_value.__aenter__.return_value = instance

        # DELETE endpoint is filtered out by allowedMethods=["GET"]
        blocked = await execute_rest_query(ds, "deleteItem", {})
        assert blocked["success"] is False

        # GET endpoint succeeds with path param interpolation
        ok = await execute_rest_query(ds, "getItem", {"path": {"id": "42"}})
        assert ok["success"] is True
        assert ok["data"] == {"id": "42", "name": "Velvet Sofa"}
        instance.request.assert_awaited_once()
        called_url = instance.request.call_args.args[1]
        assert called_url == "https://api.example.com/items/42"

"""End-to-end tests for the FastAPI + LangGraph backend using a deterministic fake LLM."""

from __future__ import annotations

from typing import Any
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage
from langgraph.checkpoint.memory import MemorySaver

from app import ws_handler
from app.graph import build_graph, latest_dom_states
from app.main import app


class FakeBoundLLM:
    def __init__(self, responses: list[AIMessage]) -> None:
        self._responses = list(responses)
        self.calls: list[list[Any]] = []

    async def ainvoke(self, messages: list[Any]) -> AIMessage:
        self.calls.append(messages)
        if not self._responses:
            raise AssertionError("FakeBoundLLM ran out of scripted responses")
        return self._responses.pop(0)


class FakeLLM:
    def __init__(self, responses: list[AIMessage]) -> None:
        self.bound = FakeBoundLLM(responses)

    def bind_tools(self, tools: list[Any]) -> FakeBoundLLM:
        return self.bound


def _reset_stores() -> None:
    ws_handler.message_store.clear()
    latest_dom_states.clear()


def test_health_and_empty_history() -> None:
    _reset_stores()
    client = TestClient(app)
    assert client.get("/health").json() == {"status": "ok"}
    assert client.get("/api/conversations/missing-id/messages").json() == []


def test_plain_chat_and_rest_rehydration() -> None:
    _reset_stores()
    fake_llm = FakeLLM([AIMessage(content="Hello! I can help you browse.")])
    graph = build_graph(llm=fake_llm, graph_checkpointer=MemorySaver())

    with patch.object(ws_handler, "agent_graph", graph):
        client = TestClient(app)
        with client.websocket_connect("/") as ws:
            ws.send_json(
                {"type": "conversation.join", "payload": {"conversation_id": "c1"}}
            )
            ws.send_json(
                {
                    "type": "page.observed",
                    "payload": {
                        "conversation_id": "c1",
                        "elements": [{"tag": "button", "id": "office-btn", "text": "Office"}],
                    },
                }
            )
            ws.send_json(
                {
                    "type": "chat.send",
                    "payload": {"conversation_id": "c1", "text": "Hi there"},
                }
            )

            events = [ws.receive_json(), ws.receive_json(), ws.receive_json()]

    assert events[0] == {"type": "agent.status", "payload": {"status": "typing"}}
    assert events[1]["type"] == "message.created"
    assert events[1]["payload"]["role"] == "assistant"
    assert events[1]["payload"]["content"] == "Hello! I can help you browse."
    assert events[2] == {"type": "agent.status", "payload": {"status": "idle"}}

    # System prompt injected live DOM observation
    system_prompt = fake_llm.bound.calls[0][0].content
    assert '<button id="office-btn">Office</button>' in system_prompt

    # User message was stored for REST rehydration without echoing over WS
    history = client.get("/api/conversations/c1/messages").json()
    assert [m["role"] for m in history] == ["user", "assistant"]
    assert history[0]["content"] == "Hi there"


def test_hitl_observe_approve_verify_flow() -> None:
    _reset_stores()
    fake_llm = FakeLLM(
        [
            # Turn 1: read-only observation auto-executes
            AIMessage(
                content="",
                tool_calls=[
                    {
                        "name": "stage_browser_actions",
                        "args": {"actions": [{"action": "explore_dom"}]},
                        "id": "call-observe-1",
                    }
                ],
            ),
            # Turn 2: mutating click requires human approval
            AIMessage(
                content="",
                tool_calls=[
                    {
                        "name": "stage_browser_actions",
                        "args": {
                            "actions": [{"action": "click", "selector": '[data-ai-id="ai-1"]'}]
                        },
                        "id": "call-click-2",
                    }
                ],
            ),
            # Turn 3: final verification reply after action result
            AIMessage(content="I clicked the Office filter and verified it is active."),
        ]
    )
    graph = build_graph(llm=fake_llm, graph_checkpointer=MemorySaver())

    with patch.object(ws_handler, "agent_graph", graph):
        client = TestClient(app)
        with client.websocket_connect("/") as ws:
            ws.send_json(
                {"type": "conversation.join", "payload": {"conversation_id": "c2"}}
            )
            ws.send_json(
                {
                    "type": "chat.send",
                    "payload": {"conversation_id": "c2", "text": "Filter by Office"},
                }
            )

            ev_typing = ws.receive_json()
            ev_observe = ws.receive_json()
            ev_running = ws.receive_json()
            assert ev_typing["payload"]["status"] == "typing"
            assert ev_observe["type"] == "message.created"
            assert ev_observe["payload"]["browser_actions"] == [{"action": "explore_dom"}]
            assert ev_running["payload"]["status"] == "running_browser"

            # Return DOM exploration result -> agent proposes click -> HITL card
            ws.send_json(
                {
                    "type": "action.result",
                    "payload": {
                        "conversation_id": "c2",
                        "message_id": ev_observe["payload"]["id"],
                        "results": [
                            {
                                "action": "explore_dom",
                                "result": [
                                    {
                                        "tag": "button",
                                        "text": "Office",
                                        "selector": '[data-ai-id="ai-1"]',
                                    }
                                ],
                            }
                        ],
                    },
                }
            )

            ev_typing2 = ws.receive_json()
            ev_card = ws.receive_json()
            ev_idle = ws.receive_json()
            assert ev_typing2["payload"]["status"] == "typing"
            assert ev_card["type"] == "message.created"
            card = ev_card["payload"]["interactive_components"][0]
            assert card["type"] == "confirmation_card"
            assert card["status"] == "pending"
            assert "Click on '[data-ai-id=\"ai-1\"]'" in card["description"]
            assert ev_idle["payload"]["status"] == "idle"

            # Approve actions
            ws.send_json(
                {
                    "type": "interaction.submit",
                    "payload": {
                        "conversation_id": "c2",
                        "message_id": ev_card["payload"]["id"],
                        "component_id": card["id"],
                        "action_id": "approve_actions",
                    },
                }
            )

            ev_updated = ws.receive_json()
            ev_running2 = ws.receive_json()
            assert ev_updated["type"] == "message.updated"
            assert ev_updated["payload"]["interactive_components"][0]["status"] == "confirmed"
            assert ev_updated["payload"]["browser_actions"] == [
                {"action": "click", "selector": '[data-ai-id="ai-1"]'}
            ]
            assert ev_running2["payload"]["status"] == "running_browser"

            # Send click result -> agent verifies and replies
            ws.send_json(
                {
                    "type": "action.result",
                    "payload": {
                        "conversation_id": "c2",
                        "message_id": ev_card["payload"]["id"],
                        "results": [{"action": "click", "status": "success"}],
                    },
                }
            )

            ev_typing3 = ws.receive_json()
            ev_final = ws.receive_json()
            ev_idle2 = ws.receive_json()
            assert ev_typing3["payload"]["status"] == "typing"
            assert ev_final["payload"]["content"] == (
                "I clicked the Office filter and verified it is active."
            )
            assert ev_idle2["payload"]["status"] == "idle"


def test_hitl_cancel_keeps_next_turn_valid() -> None:
    _reset_stores()
    fake_llm = FakeLLM(
        [
            AIMessage(
                content="",
                tool_calls=[
                    {
                        "name": "stage_browser_actions",
                        "args": {"actions": [{"action": "navigate", "url": "https://example.com"}]},
                        "id": "call-nav-1",
                    }
                ],
            ),
            AIMessage(content="Okay, we stayed on this page!"),
        ]
    )
    graph = build_graph(llm=fake_llm, graph_checkpointer=MemorySaver())

    with patch.object(ws_handler, "agent_graph", graph):
        client = TestClient(app)
        with client.websocket_connect("/") as ws:
            ws.send_json(
                {"type": "conversation.join", "payload": {"conversation_id": "c3"}}
            )
            ws.send_json(
                {
                    "type": "chat.send",
                    "payload": {"conversation_id": "c3", "text": "Go to example.com"},
                }
            )
            ws.receive_json()  # typing
            ev_card = ws.receive_json()
            ws.receive_json()  # idle

            card = ev_card["payload"]["interactive_components"][0]
            ws.send_json(
                {
                    "type": "interaction.submit",
                    "payload": {
                        "conversation_id": "c3",
                        "message_id": ev_card["payload"]["id"],
                        "component_id": card["id"],
                        "action_id": "cancel_actions",
                    },
                }
            )

            ev_updated = ws.receive_json()
            ev_idle = ws.receive_json()
            assert ev_updated["payload"]["interactive_components"][0]["status"] == "cancelled"
            assert ev_idle["payload"]["status"] == "idle"

            # Next turn still succeeds and includes a matching ToolMessage for call-nav-1
            ws.send_json(
                {
                    "type": "chat.send",
                    "payload": {"conversation_id": "c3", "text": "Never mind, thanks"},
                }
            )
            ws.receive_json()  # typing
            ev_reply = ws.receive_json()
            ws.receive_json()  # idle
            assert ev_reply["payload"]["content"] == "Okay, we stayed on this page!"

    second_call_messages = fake_llm.bound.calls[1]
    tool_msgs = [m for m in second_call_messages if getattr(m, "tool_call_id", None) == "call-nav-1"]
    assert len(tool_msgs) == 1
    assert "cancelled" in tool_msgs[0].content


def test_content_block_list_response_and_empty_retry() -> None:
    _reset_stores()
    fake_llm = FakeLLM(
        [
            AIMessage(content=""),
            AIMessage(content=[{"type": "text", "text": "Recovered from empty response."}]),
        ]
    )
    graph = build_graph(llm=fake_llm, graph_checkpointer=MemorySaver())

    with patch.object(ws_handler, "agent_graph", graph):
        client = TestClient(app)
        with client.websocket_connect("/") as ws:
            ws.send_json(
                {"type": "chat.send", "payload": {"conversation_id": "c4", "text": "Ping"}}
            )
            ws.receive_json()  # typing
            ev_msg = ws.receive_json()
            ws.receive_json()  # idle

    assert ev_msg["payload"]["content"] == "Recovered from empty response."
    assert len(fake_llm.bound.calls) == 2

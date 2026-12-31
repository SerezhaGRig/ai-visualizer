"""Shared LangGraph state definition and per-conversation runtime stores."""

from typing import Annotated, Any, TypedDict

from langchain_core.messages import BaseMessage
from langgraph.graph.message import add_messages


class GraphState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]
    pending_tool_calls: list[dict[str, Any]]
    client_execution_required: bool
    latest_dom_state: str | None
    final_response: str | None


# Per-conversation runtime context caches
latest_dom_states: dict[str, str] = {}
system_prompts: dict[str, str] = {}
data_sources_store: dict[str, list[dict[str, Any]]] = {}
dom_tools_store: dict[str, list[dict[str, Any]]] = {}
conversation_bot_map: dict[str, str] = {}


def extract_text(content: Any) -> str:
    """Normalize LangChain message content (string or content-block list) to plain text."""
    if content is None:
        return ""
    if isinstance(content, str):
        return content
    if isinstance(content, list):
        parts: list[str] = []
        for item in content:
            if isinstance(item, str):
                parts.append(item)
            elif isinstance(item, dict) and item.get("type") == "text":
                parts.append(str(item.get("text", "")))
            elif isinstance(item, dict) and "text" in item:
                parts.append(str(item.get("text", "")))
        return "".join(parts)
    return str(content)


def reset_runtime_stores() -> None:
    latest_dom_states.clear()
    system_prompts.clear()
    data_sources_store.clear()
    dom_tools_store.clear()
    conversation_bot_map.clear()

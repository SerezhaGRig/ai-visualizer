"""Browser automation sub-agent speaking MCP JSON-RPC 2.0 (`observe_page` / `interact_with_page`)."""

import json
import logging
import time
from typing import Any

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import SystemMessage, ToolMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool
from langgraph.graph import END
from langgraph.types import Command
from pydantic import BaseModel

from app.chatbot.dom_formatter import format_dom_state
from app.chatbot.state import (
    GraphState,
    dom_tools_store,
    extract_text,
    latest_dom_states,
)
from app.llm import create_llm
from app.models import (
    BrowserInteractionInput,
    BrowserQueryInput,
    InteractWithPageInput,
    ObservePageInput,
)

logger = logging.getLogger(__name__)

_mcp_counter = 0


def generate_mcp_id(prefix: str = "dom") -> str:
    global _mcp_counter
    _mcp_counter += 1
    return f"{prefix}-{int(time.time() * 1000)}-{_mcp_counter}"


def convert_mcp_to_openai_tool(mcp_tool: dict[str, Any]) -> dict[str, Any]:
    return {
        "type": "function",
        "function": {
            "name": mcp_tool.get("name", ""),
            "description": mcp_tool.get("description", ""),
            "parameters": mcp_tool.get("inputSchema") or {"type": "object", "properties": {}},
        },
    }


@tool("observe_page", args_schema=ObservePageInput)
def observe_page(queries: list[BrowserQueryInput]) -> str:
    """Use this tool to observe the page.

    ALWAYS use this first to get the current state of the page before attempting
    to interact with it.
    """
    return f"Staged {len(queries)} browser queries for execution."


@tool("interact_with_page", args_schema=InteractWithPageInput)
def interact_with_page(actions: list[BrowserInteractionInput]) -> str:
    """Use this tool to execute interactions on the page.

    Only use this AFTER you have observed the page.
    """
    return f"Staged {len(actions)} browser interactions for execution."


STATIC_BROWSER_TOOLS = [observe_page, interact_with_page]

BROWSER_SYSTEM_PROMPT = """You are a helpful autonomous browser automation assistant.
Your goal is to help the user navigate the current web page.
CRITICAL RULES:
1. NO GUESSING SELECTORS: You MUST use the exact '[data-ai-id="..."]' selector provided by 'observe_page'. NEVER guess standard CSS selectors like #ids or .classes. If you do not have the 'observe_page' results, you MUST call 'observe_page' first!
2. HIDDEN ELEMENTS: If an element is marked as '(visually hidden)', you CANNOT click it directly. You MUST first click the toggle, menu, or button that reveals it in the SAME sequence (e.g., Action 1: Click Toggle, Action 2: Click Hidden Item). Do NOT propose an action on a hidden element by itself.
3. BATCH YOUR ACTIONS & PROVIDE REASONS: You CAN and SHOULD pass multiple actions in a single 'interact_with_page' call if they are part of a logical sequence. Whenever you propose interactive actions (such as 'click', 'hover', 'fill', 'drag_slider', 'select'), ALWAYS provide a concise 'reason' explaining what the action achieves (e.g. reason: "Open filter drawer", reason: "Filter by modern style"). This reason is shown to the user on their approval card so they clearly understand why the action is being performed instead of seeing raw technical IDs.
4. REFRESH & CLARIFY: If the user asks you to interact with an element that you CANNOT FIND in the current DOM state, DO NOT give up or output a blank response! First, call 'observe_page' to refresh your DOM state. If you still cannot find it, or if the user's request is too ambiguous, you MUST reply with a text message asking the user for clarification before declaring failure.
5. VERIFY YOUR ACTIONS: When you receive the result of a browser interaction, you MUST look at the CURRENT DOM STATE to verify if the action achieved the user's goal.
6. TASK COMPLETION: If you have successfully verified that the user's goal is complete, you MUST reply directly to the user with a short message confirming exactly what you verified. Do NOT output an empty string when finishing a task.
7. VISUAL GUIDANCE: If you are simply highlighting or pointing out something on the screen for the user to see, use 'spotlight_element' with a descriptive 'text' label. It automatically dismisses when the user clicks or interacts with the page. Use 'hover' if you just need to trigger hover states.
8. SCROLLING & LOADING CONTENT:
   - You must ONLY interact with and observe content that is currently loaded in the DOM.
   - NEVER autonomously scroll down infinite feeds or long pages on your own to hunt for content.
   - If the user asks you to find an item that is not present in the currently loaded DOM, explain that it wasn't found in the current view and ask if they would like you to scroll down.
   - When proposing a 'scroll' action, you MUST provide a clear 'reason' so the user understands why approval is requested on the confirmation card."""


def _clean_dict(obj: Any) -> dict[str, Any]:
    if isinstance(obj, BaseModel):
        return obj.model_dump(exclude_none=True)
    if isinstance(obj, dict):
        return {k: v for k, v in obj.items() if v is not None}
    return {}


def make_browser_node(llm: BaseChatModel | None = None):
    base_llm_cache: BaseChatModel | None = llm

    def get_base_llm() -> BaseChatModel:
        nonlocal base_llm_cache
        if base_llm_cache is None:
            base_llm_cache = create_llm()
        return base_llm_cache

    async def browser_subgraph_node(
        state: GraphState, config: RunnableConfig
    ) -> Command:
        configurable = config.get("configurable") or {}
        conversation_id = configurable.get("thread_id")
        current_dom = (
            latest_dom_states.get(conversation_id)
            if conversation_id and latest_dom_states.get(conversation_id)
            else state.get("latest_dom_state")
        )

        dynamic_tools = (
            dom_tools_store.get(conversation_id) if conversation_id else None
        )
        active_tools: list[Any] = (
            [convert_mcp_to_openai_tool(t) for t in dynamic_tools]
            if dynamic_tools
            else STATIC_BROWSER_TOOLS
        )
        llm_with_tools = get_base_llm().bind_tools(active_tools)

        prompt = BROWSER_SYSTEM_PROMPT
        if current_dom:
            formatted_dom = format_dom_state(current_dom)
            prompt += f"\n\nCURRENT DOM STATE (automatically updated):\n{formatted_dom}"
        else:
            prompt += (
                "\n\nCRITICAL: YOU DO NOT HAVE THE DOM STATE YET. You MUST call "
                "'observe_page' BEFORE you can call 'interact_with_page'. "
                "DO NOT GUESS SELECTORS!"
            )

        messages_with_system = [
            SystemMessage(content=prompt),
            *state.get("messages", []),
        ]
        response = await llm_with_tools.ainvoke(messages_with_system, config)
        response_text = extract_text(response.content)

        retries = 0
        while (
            retries < 3
            and not getattr(response, "tool_calls", None)
            and response_text.strip() == ""
        ):
            logger.warning(
                "[browser_subgraph_node] Empty LLM response. Retrying (%d/3)",
                retries + 1,
            )
            messages_with_system.append(
                SystemMessage(
                    content=(
                        "CRITICAL ERROR: Your previous response was completely empty. "
                        "You MUST respond with either a text message to the user or "
                        "call the available tools. Do not output blank text."
                    )
                )
            )
            response = await llm_with_tools.ainvoke(messages_with_system, config)
            response_text = extract_text(response.content)
            retries += 1

        tool_calls = getattr(response, "tool_calls", None) or []
        if tool_calls:
            pending_tool_calls: list[dict[str, Any]] = []
            for tc in tool_calls:
                tc_name = tc.get("name", "")
                tc_id = tc.get("id")
                tc_args = tc.get("args") or {}

                if tc_name == "observe_page" and isinstance(
                    tc_args.get("queries"), list
                ):
                    queries = tc_args["queries"]
                    for query in queries:
                        pending_tool_calls.append(
                            {
                                "jsonrpc": "2.0",
                                "id": (
                                    str(tc_id)
                                    if len(queries) == 1 and tc_id
                                    else generate_mcp_id("dom")
                                ),
                                "method": "tools/call",
                                "params": {
                                    "name": "observe_page",
                                    "arguments": _clean_dict(query),
                                },
                            }
                        )
                elif tc_name == "interact_with_page" and isinstance(
                    tc_args.get("actions"), list
                ):
                    actions = tc_args["actions"]
                    for action in actions:
                        pending_tool_calls.append(
                            {
                                "jsonrpc": "2.0",
                                "id": (
                                    str(tc_id)
                                    if len(actions) == 1 and tc_id
                                    else generate_mcp_id("dom")
                                ),
                                "method": "tools/call",
                                "params": {
                                    "name": "interact_with_page",
                                    "arguments": _clean_dict(action),
                                },
                            }
                        )
                else:
                    pending_tool_calls.append(
                        {
                            "jsonrpc": "2.0",
                            "id": str(tc_id) if tc_id else generate_mcp_id("dom"),
                            "method": "tools/call",
                            "params": {
                                "name": tc_name,
                                "arguments": _clean_dict(tc_args),
                            },
                        }
                    )

            if not pending_tool_calls:
                return Command(
                    goto="browser_agent",
                    update={
                        "messages": [
                            response,
                            SystemMessage(
                                content=(
                                    "You called a tool with empty arguments. "
                                    "You MUST provide the required arguments."
                                )
                            ),
                        ]
                    },
                )

            has_interaction = any(
                req["params"]["name"] == "interact_with_page"
                for req in pending_tool_calls
            )
            if has_interaction and not current_dom:
                logger.warning(
                    "[browser_subgraph_node] Intercepted interact_with_page without DOM state"
                )
                err_msgs = [
                    ToolMessage(
                        content=json.dumps(
                            [
                                {
                                    "status": "error",
                                    "message": (
                                        "CRITICAL ERROR: You cannot call "
                                        "'interact_with_page' because you DO NOT HAVE "
                                        "THE DOM STATE yet! Call 'observe_page' FIRST!"
                                    ),
                                }
                            ]
                        ),
                        tool_call_id=str(tc.get("id") or "unknown"),
                        name=str(tc.get("name") or "interact_with_page"),
                    )
                    for tc in tool_calls
                ]
                return Command(
                    goto="browser_agent",
                    update={"messages": [response, *err_msgs]},
                )

            return Command(
                goto="client_execution",
                update={
                    "messages": [response],
                    "pending_tool_calls": pending_tool_calls,
                    "client_execution_required": True,
                    "final_response": response_text or None,
                },
            )

        return Command(
            goto=END,
            update={
                "messages": [response],
                "final_response": response_text,
            },
        )

    return browser_subgraph_node

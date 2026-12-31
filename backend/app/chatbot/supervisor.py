"""Supervisor node coordinating direct replies, browser automation, and external REST APIs."""

import logging
from typing import Any

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool
from langgraph.types import Command

from app.chatbot.state import (
    GraphState,
    data_sources_store,
    extract_text,
    system_prompts,
)
from app.llm import create_llm
from app.storage import get_storage

logger = logging.getLogger(__name__)


@tool("delegate_to_browser")
def delegate_to_browser() -> str:
    """Delegate control to the browser agent when you need to observe the DOM, take a screenshot, or interact with a webpage."""
    return "Delegating to browser_agent"


@tool("delegate_to_external")
def delegate_to_external() -> str:
    """Delegate to the External Service agent when you need to query external databases, search knowledge bases, or fetch data from third-party REST APIs."""
    return "Delegating to external_agent"


def make_supervisor_node(llm: BaseChatModel | None = None):
    base_llm_cache: BaseChatModel | None = llm

    def get_base_llm() -> BaseChatModel:
        nonlocal base_llm_cache
        if base_llm_cache is None:
            base_llm_cache = create_llm()
        return base_llm_cache

    def _route_tool_call(tool_name: str, can_use_browser: bool, has_external: bool) -> str:
        lowered = tool_name.lower()
        if has_external and (
            lowered == "delegate_to_external"
            or "external" in lowered
            or lowered in {"query_rest", "list_sources"}
        ):
            return "external_agent"
        if can_use_browser or (
            lowered == "delegate_to_browser"
            or "browser" in lowered
            or "page" in lowered
            or "dom" in lowered
        ):
            return "browser_agent"
        return "external_agent" if has_external else "browser_agent"

    async def supervisor_node(
        state: GraphState, config: RunnableConfig
    ) -> Command | dict[str, Any]:
        configurable = config.get("configurable") or {}
        conversation_id = configurable.get("thread_id")

        capabilities: list[str] = []
        if conversation_id:
            capabilities = await get_storage().messages.get_capabilities(conversation_id)
        can_use_browser = "browser" in capabilities

        data_sources = (
            data_sources_store.get(conversation_id) or [] if conversation_id else []
        )
        has_external = any(bool(ds.get("specUrl")) for ds in data_sources)

        active_tools: list[Any] = []
        custom_prompt = (
            system_prompts.get(conversation_id) if conversation_id else None
        )
        prompt_text = f"{custom_prompt}\n\n" if custom_prompt else ""
        prompt_text += (
            "You are the master supervisor agent coordinating a multi-agent system.\n"
            "Your job is to read the user's request and decide whether to handle it "
            "yourself (by replying directly) OR delegate it to a specialized sub-agent.\n\n"
            "Available Sub-Agents:\n"
        )

        if can_use_browser:
            active_tools.append(delegate_to_browser)
            prompt_text += (
                "- Browser Agent: Can explore the DOM, take screenshots, and interact "
                "with the webpage. Use 'delegate_to_browser'.\n"
            )
        if has_external:
            active_tools.append(delegate_to_external)
            prompt_text += (
                "- External Agent: Can query third-party REST APIs and external data "
                "sources. Use 'delegate_to_external'.\n"
            )
        if not can_use_browser and not has_external:
            prompt_text += "None. You are currently running in text-only mode.\n"

        prompt_text += "\nIf the user asks a general question, reply directly."
        if can_use_browser:
            prompt_text += (
                "\nIf the user wants to interact with or inspect the webpage, ALWAYS "
                "use the 'delegate_to_browser' tool."
            )
        if has_external:
            prompt_text += (
                "\nIf the user wants to fetch data from an external API or service, "
                "ALWAYS use the 'delegate_to_external' tool."
            )

        messages_with_system = [
            SystemMessage(content=prompt_text),
            *state.get("messages", []),
        ]

        base_llm = get_base_llm()
        bound_llm: Any = (
            base_llm.bind_tools(active_tools) if active_tools else base_llm
        )
        response = await bound_llm.ainvoke(messages_with_system, config)

        tool_calls = getattr(response, "tool_calls", None) or []
        if tool_calls:
            target = _route_tool_call(
                str(tool_calls[0].get("name", "")),
                can_use_browser=can_use_browser,
                has_external=has_external,
            )
            logger.info("[supervisor_node] Delegating to %s", target)
            return Command(goto=target)

        response_text = extract_text(response.content)
        retries = 0
        while retries < 3 and not tool_calls and response_text.strip() == "":
            logger.warning(
                "[supervisor_node] Empty direct response. Retrying (%d/3)",
                retries + 1,
            )
            messages_with_system.append(
                SystemMessage(
                    content=(
                        "Your previous response was completely empty. You MUST respond "
                        "with a text message or call an available delegation tool."
                    )
                )
            )
            response = await bound_llm.ainvoke(messages_with_system, config)
            tool_calls = getattr(response, "tool_calls", None) or []
            if tool_calls:
                target = _route_tool_call(
                    str(tool_calls[0].get("name", "")),
                    can_use_browser=can_use_browser,
                    has_external=has_external,
                )
                return Command(goto=target)
            response_text = extract_text(response.content)
            retries += 1

        return {
            "messages": [response],
            "final_response": response_text,
        }

    return supervisor_node

"""Stateful LangGraph agent with Human-in-the-Loop approval interrupts."""

import logging
from typing import Annotated, Any, TypedDict

from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import BaseMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from pydantic import BaseModel

from app.llm import create_llm
from app.tools import TOOLS

logger = logging.getLogger(__name__)

SYSTEM_PROMPT = """You are a helpful autonomous browser automation assistant.
Your goal is to help the user navigate the current web page.
CRITICAL RULES:
1. ALWAYS use the 'stage_browser_actions' tool if you need to interact with the page.
2. If you do not know the exact CSS selector or layout of the page, first use the 'explore_dom' action to look at the page. You can provide a 'selector' parameter to narrow the search area.
3. WHEN YOU RECEIVE the results of 'explore_dom', you will see a 'selector' field for each element. You MUST use this exact selector when calling actions like 'click' or 'fill'. Do NOT guess CSS selectors.
4. VERIFY YOUR ACTIONS: When you receive the result of a browser action (e.g., a click succeeded), you MUST look at the CURRENT DOM STATE to verify if the action actually achieved the user's goal. If the state did not change as expected, try another approach.
5. TASK COMPLETION: If you have successfully verified that the user's goal is complete, you MUST reply directly to the user with a short message confirming exactly what you verified (e.g., "I've clicked the Office filter and verified that it is now active."). Do NOT output an empty string when finishing a task."""


class GraphState(TypedDict):
    messages: Annotated[list[BaseMessage], add_messages]
    pending_browser_actions: list[dict[str, Any]]
    requires_human_approval: bool
    final_response: str | None
    latest_dom_state: str | None


latest_dom_states: dict[str, str] = {}
checkpointer = MemorySaver()


def _extract_text(content: Any) -> str:
    """Normalize LangChain message content (str or content-block list) to text."""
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
        return "".join(parts)
    return str(content)


def _normalize_actions(raw_actions: Any) -> list[dict[str, Any]]:
    normalized: list[dict[str, Any]] = []
    if not isinstance(raw_actions, list):
        return normalized
    for action in raw_actions:
        if isinstance(action, BaseModel):
            normalized.append(action.model_dump(exclude_none=True))
        elif isinstance(action, dict):
            normalized.append({k: v for k, v in action.items() if v is not None})
    return normalized


def build_graph(
    llm: BaseChatModel | None = None,
    graph_checkpointer: MemorySaver | None = None,
):
    """Compile the LangGraph agent workflow with HITL interrupts."""
    cached_bound_llm: Any = llm.bind_tools(TOOLS) if llm is not None else None

    def get_bound_llm() -> Any:
        nonlocal cached_bound_llm
        if cached_bound_llm is None:
            cached_bound_llm = create_llm().bind_tools(TOOLS)
        return cached_bound_llm

    async def call_model(
        state: GraphState, config: RunnableConfig
    ) -> dict[str, Any]:
        configurable = config.get("configurable") or {}
        conversation_id = configurable.get("thread_id")
        current_dom = (
            latest_dom_states.get(conversation_id)
            if conversation_id and conversation_id in latest_dom_states
            else state.get("latest_dom_state")
        )

        prompt = SYSTEM_PROMPT
        if current_dom:
            prompt += f"\n\nCURRENT DOM STATE (automatically updated):\n{current_dom}"

        messages_with_system: list[BaseMessage] = [
            SystemMessage(content=prompt),
            *state.get("messages", []),
        ]

        bound_llm = get_bound_llm()
        response = await bound_llm.ainvoke(messages_with_system)

        retries = 0
        while (
            retries < 2
            and not getattr(response, "tool_calls", None)
            and _extract_text(response.content).strip() == ""
        ):
            logger.info("[call_model] Empty response received. Retrying (%d/2)", retries + 1)
            messages_with_system.append(
                SystemMessage(
                    content=(
                        "Your previous response was completely empty. You must either "
                        "output a text message to the user, or call the "
                        "'stage_browser_actions' tool. Do not output blank text."
                    )
                )
            )
            response = await bound_llm.ainvoke(messages_with_system)
            retries += 1

        tool_calls = getattr(response, "tool_calls", None) or []
        text_content = _extract_text(response.content)

        logger.info("[call_model] Content: %r", text_content)
        logger.info("[call_model] Tool calls: %r", tool_calls)

        pending_actions: list[dict[str, Any]] = []
        requires_approval = False
        final_response: str | None = None

        if tool_calls:
            for tool_call in tool_calls:
                if tool_call.get("name") == "stage_browser_actions":
                    args = tool_call.get("args") or {}
                    pending_actions = _normalize_actions(args.get("actions"))
                    requires_approval = True
        else:
            final_response = text_content

        return {
            "messages": [response],
            "pending_browser_actions": pending_actions,
            "requires_human_approval": requires_approval,
            "final_response": final_response,
        }

    def should_require_approval(state: GraphState) -> str:
        if state.get("requires_human_approval"):
            return "human_approval"
        return END

    async def human_approval(state: GraphState) -> dict[str, Any]:
        # Execution pauses before this node via `interrupt_before`.
        return {"requires_human_approval": False}

    builder = StateGraph(GraphState)
    builder.add_node("agent", call_model)
    builder.add_node("human_approval", human_approval)
    builder.add_edge(START, "agent")
    builder.add_conditional_edges(
        "agent",
        should_require_approval,
        {"human_approval": "human_approval", END: END},
    )
    builder.add_edge("human_approval", "agent")

    return builder.compile(
        checkpointer=graph_checkpointer if graph_checkpointer is not None else checkpointer,
        interrupt_before=["human_approval"],
    )


agent_graph = build_graph()

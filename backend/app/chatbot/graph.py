"""Multi-agent LangGraph compilation (Supervisor + Browser Agent + External API Agent)."""

from typing import Any

from langchain_core.language_models.chat_models import BaseChatModel
from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.graph import END, START, StateGraph

from app.chatbot.browser_agent import make_browser_node
from app.chatbot.external_agent import make_external_node
from app.chatbot.state import GraphState
from app.chatbot.supervisor import make_supervisor_node
from app.storage import get_storage


async def client_execution_node(state: GraphState) -> dict[str, Any]:
    return {"client_execution_required": False}


def build_multi_agent_graph(
    supervisor_llm: BaseChatModel | None = None,
    browser_llm: BaseChatModel | None = None,
    external_llm: BaseChatModel | None = None,
    checkpointer: BaseCheckpointSaver | None = None,
):
    """Compile the multi-agent workflow with HITL `client_execution` interrupt."""
    builder = StateGraph(GraphState)
    builder.add_node(
        "supervisor",
        make_supervisor_node(supervisor_llm),
        destinations=("browser_agent", "external_agent", END),
    )
    builder.add_node(
        "browser_agent",
        make_browser_node(browser_llm),
        destinations=("client_execution", "browser_agent", "supervisor", END),
    )
    builder.add_node(
        "external_agent",
        make_external_node(external_llm),
        destinations=("supervisor", END),
    )
    builder.add_node("client_execution", client_execution_node)

    builder.add_edge(START, "supervisor")
    builder.add_edge("client_execution", "supervisor")

    active_checkpointer = (
        checkpointer if checkpointer is not None else get_storage().checkpointer
    )
    return builder.compile(
        checkpointer=active_checkpointer,
        interrupt_before=["client_execution"],
    )


_compiled_graph: Any = None


def get_agent_graph() -> Any:
    global _compiled_graph
    if _compiled_graph is None:
        _compiled_graph = build_multi_agent_graph()
    return _compiled_graph


def reset_agent_graph() -> None:
    global _compiled_graph
    _compiled_graph = None

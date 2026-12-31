"""LangChain tool definitions for browser automation staging."""

from __future__ import annotations

from langchain_core.tools import tool

from app.models import BrowserAction, StageBrowserActionsInput


@tool("stage_browser_actions", args_schema=StageBrowserActionsInput)
def stage_browser_actions(actions: list[BrowserAction]) -> str:
    """Use this tool to stage a list of browser actions.

    IMPORTANT: If you do not know the current state of the page (e.g. what buttons
    or inputs are available), you MUST first use the 'explore_dom' or
    'take_screenshot' actions to observe the page BEFORE attempting to 'click'
    or 'fill'.
    """
    return f"Staged {len(actions)} browser actions for execution."


TOOLS = [stage_browser_actions]

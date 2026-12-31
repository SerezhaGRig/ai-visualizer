"""Pydantic models matching the @your-org/agent-chat REST & WebSocket protocol."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

ActionType = Literal[
    "navigate",
    "click",
    "fill",
    "select",
    "check",
    "uncheck",
    "press_key",
    "scroll",
    "wait",
    "explore_dom",
    "take_screenshot",
]


class BrowserAction(BaseModel):
    action: ActionType
    selector: str | None = None
    url: str | None = None
    text: str | None = None
    value: str | None = None
    key: str | None = None
    wait_until: Literal["load", "domcontentloaded", "networkidle0"] | None = None
    wait_for_navigation: bool | None = None
    clear_first: bool | None = None
    direction: Literal["up", "down"] | None = None
    amount: float | None = None
    timeout_ms: int | None = None


class ButtonDescriptor(BaseModel):
    label: str
    action_id: str
    style: Literal["primary", "secondary", "danger"] | None = None


class ButtonGroupComponent(BaseModel):
    type: Literal["button_group"] = "button_group"
    id: str
    disabled: bool | None = None
    buttons: list[ButtonDescriptor]


class ConfirmationAction(BaseModel):
    label: str
    action_id: str


class ConfirmationActions(BaseModel):
    confirm: ConfirmationAction
    cancel: ConfirmationAction


class ConfirmationCardComponent(BaseModel):
    type: Literal["confirmation_card"] = "confirmation_card"
    id: str
    title: str
    description: str | None = None
    preview_data: dict[str, str] | None = None
    status: Literal["pending", "confirmed", "cancelled"] | None = None
    actions: ConfirmationActions


InteractiveComponent = ButtonGroupComponent | ConfirmationCardComponent


class ChatMessage(BaseModel):
    id: str
    role: Literal["user", "assistant", "system"]
    content: str
    created_at: str
    interactive_components: list[InteractiveComponent] | None = None
    browser_actions: list[dict[str, Any]] | None = None

    def to_payload(self) -> dict[str, Any]:
        return self.model_dump(exclude_none=True)


class StageBrowserActionsInput(BaseModel):
    actions: list[BrowserAction] = Field(
        ..., description="List of browser automation actions to stage."
    )

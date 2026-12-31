"""Pydantic models for REST APIs, WebSocket events, MCP JSON-RPC, and Bot/External configs."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

# ── MCP JSON-RPC 2.0 ─────────────────────────────────────────────────


class McpToolCallParams(BaseModel):
    name: str
    arguments: dict[str, Any] = Field(default_factory=dict)


class McpToolCallRequest(BaseModel):
    jsonrpc: Literal["2.0"] = "2.0"
    id: str
    method: Literal["tools/call"] = "tools/call"
    params: McpToolCallParams


class McpError(BaseModel):
    code: int
    message: str
    data: Any | None = None


class McpToolCallResponse(BaseModel):
    jsonrpc: Literal["2.0"] = "2.0"
    id: str
    result: Any | None = None
    error: McpError | None = None


class McpToolDefinition(BaseModel):
    name: str
    description: str = ""
    inputSchema: dict[str, Any] = Field(default_factory=dict)


# ── Interactive UI Components ────────────────────────────────────────


class ButtonDescriptor(BaseModel):
    label: str
    action_id: str
    style: Literal["primary", "secondary", "danger"] | None = None


class ButtonGroupComponent(BaseModel):
    type: Literal["button_group"] = "button_group"
    id: str
    disabled: bool | None = None
    buttons: list[ButtonDescriptor]


class SelectableActionItem(BaseModel):
    id: str
    description: str
    selected: bool | None = True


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
    items: list[SelectableActionItem] | None = None
    selection_mode: Literal["none", "single", "multiple"] | None = None
    preview_data: dict[str, str] | None = None
    status: Literal["pending", "confirmed", "cancelled"] | None = None
    actions: ConfirmationActions


class ToastAction(BaseModel):
    label: str
    target_selector: str | None = None


class ToastComponent(BaseModel):
    type: Literal["toast"] = "toast"
    id: str
    message: str
    action: ToastAction | None = None


InteractiveComponent = (
    ButtonGroupComponent | ConfirmationCardComponent | ToastComponent
)


# ── Chat Messages ────────────────────────────────────────────────────


class ChatMessage(BaseModel):
    id: str
    role: Literal["user", "assistant", "system"]
    content: str
    created_at: str
    interactive_components: list[dict[str, Any]] | None = None
    tool_requests: list[dict[str, Any]] | None = None
    isHidden: bool | None = None

    def to_payload(self) -> dict[str, Any]:
        return self.model_dump(exclude_none=True)


# ── Bot Configurations & External Data Sources ──────────────────────

HttpMethod = Literal["GET", "POST", "PUT", "PATCH", "DELETE"]


class DataSourceAuth(BaseModel):
    type: Literal["bearer", "api_key", "basic"]
    token: str
    headerName: str | None = None


class RestDataSourceConfig(BaseModel):
    id: str
    baseUrl: str
    specUrl: str | None = None
    allowedMethods: list[HttpMethod] | None = None
    auth: DataSourceAuth | None = None
    headers: dict[str, str] | None = None


class BotConfig(BaseModel):
    id: str
    name: str = Field(..., min_length=1)
    systemPrompt: str | None = None
    dataSources: list[RestDataSourceConfig] | None = None
    capabilities: list[str] | None = None

    def to_payload(self) -> dict[str, Any]:
        return self.model_dump(exclude_none=True)


class BotConfigInput(BaseModel):
    id: str | None = None
    name: str = Field(..., min_length=1)
    systemPrompt: str | None = None
    dataSources: list[RestDataSourceConfig] | None = None
    capabilities: list[str] | None = None


class ParamSpec(BaseModel):
    name: str
    description: str = ""
    required: bool = False
    type: str = "string"


class ExternalEndpointSpec(BaseModel):
    id: str
    method: HttpMethod
    path: str
    description: str
    pathParams: list[ParamSpec] | None = None
    queryParams: list[ParamSpec] | None = None
    bodySchema: dict[str, Any] | None = None


class ExternalServiceSpec(BaseModel):
    name: str
    description: str
    endpoints: list[ExternalEndpointSpec] = Field(default_factory=list)


# ── Browser Subagent Tool Schemas ────────────────────────────────────


class BrowserQueryInput(BaseModel):
    action: Literal[
        "explore_dom",
        "take_screenshot",
        "extract_table_data",
        "read_console_errors",
    ]
    selector: str | None = None


class ObservePageInput(BaseModel):
    queries: list[BrowserQueryInput] = Field(
        ...,
        description="List of browser queries (e.g. explore_dom) to execute.",
    )


class BrowserInteractionInput(BaseModel):
    action: Literal[
        "navigate",
        "click",
        "hover",
        "spotlight_element",
        "drag_slider",
        "show_callout_bubble",
        "fill",
        "select",
        "check",
        "uncheck",
        "press_key",
        "scroll",
        "wait",
        "agent_action",
    ]
    agent_action: str | None = Field(
        default=None,
        description=(
            "The registered action ID to invoke directly (e.g. 'filter-office'). "
            "Required when action is 'agent_action'."
        ),
    )
    selector: str | None = Field(
        default=None,
        description=(
            "The EXACT selector obtained from observe_page. It MUST begin with "
            "'[data-ai-id=' (e.g. '[data-ai-id=\"ai-14\"]'). NEVER guess standard "
            "CSS selectors like #ids or .classes!"
        ),
    )
    url: str | None = None
    text: str | None = Field(
        default=None,
        description=(
            "Text to type for fill action, or text/label for show_callout_bubble "
            "and spotlight_element."
        ),
    )
    value: str | None = None
    key: str | None = None
    wait_until: Literal["load", "domcontentloaded", "networkidle0"] | None = None
    wait_for_navigation: bool | None = None
    clear_first: bool | None = None
    direction: Literal["up", "down"] | None = Field(
        default=None,
        description="Direction to scroll ('up' or 'down'). Defaults to 'down'.",
    )
    amount: float | None = Field(
        default=None,
        description="Amount of pixels to scroll.",
    )
    scroll_to: Literal["top", "bottom"] | None = Field(
        default=None,
        description="Scroll directly to 'top' or 'bottom' of the page or container.",
    )
    timeout_ms: int | None = None
    reason: str | None = Field(
        default=None,
        description=(
            "Concise explanation of why the action is being performed, shown to "
            "the user on confirmation cards."
        ),
    )


class InteractWithPageInput(BaseModel):
    actions: list[BrowserInteractionInput] = Field(
        ...,
        description="List of browser interactions (e.g. click, fill) to execute.",
    )

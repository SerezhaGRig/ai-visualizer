/* ------------------------------------------------------------------ */
/*  @your-org/agent-chat  ·  Type Barrel                              */
/* ------------------------------------------------------------------ */

// ── Re-export DOM/MCP types from @sg-org/dom-driver ─────────────────
export type {
  McpToolCallRequest,
  McpToolCallResponse,
  McpContentItem,
  McpToolDefinition,
  McpToolListResponse,
  QueryActionType,
  InteractionActionType,
  ActionType,
  BrowserQuery,
  BrowserInteraction,
  BrowserAction,
  ActionDefinition,
  ActionResult,
} from '@sg-org/dom-driver';

// ── Chat types ──────────────────────────────────────────────────────
export type {
  ButtonDescriptor,
  ButtonGroupComponent,
  SelectableActionItem,
  ConfirmationCardComponent,
  ToastComponent,
  InteractiveComponent,
  ChatMessage,
  AgentStatus,
  AgentStatusState,
} from './chat';

// ── Protocol types ──────────────────────────────────────────────────
export type { ServerEvent, ClientEvent } from './protocol';

// ── Component props ─────────────────────────────────────────────────
export type { AgentChatProps } from './props';

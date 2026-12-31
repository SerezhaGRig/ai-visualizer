/* ------------------------------------------------------------------ */
/*  @your-org/agent-chat  ·  Library Entry Point                      */
/* ------------------------------------------------------------------ */

// ── Styles (consumers import separately: '@your-org/agent-chat/styles.css') ──
// We do NOT import styles here to let consumers control when/how CSS is loaded.

// ── Components ───────────────────────────────────────────────────────
export { AgentChat } from './components/AgentChat';
export { AgentProvider, useAgentConfig } from './context/AgentProvider';
export { InteractiveWidget } from './components/InteractiveWidget';

// ── Core ─────────────────────────────────────────────────────────────
export { actionRegistry } from '@sg-org/dom-driver';
export { McpDomAdapter } from '@sg-org/dom-driver';
export { logger, type LogEntry } from './utils/logger';

// ── Hooks ────────────────────────────────────────────────────────────
export { useChatSession } from './hooks/useChatSession';
export { useAgentActions } from './hooks/useAgentActions';

// ── Types ────────────────────────────────────────────────────────────
export type {
  // Action Registry
  ActionDefinition,
  ActionResult,

  // Browser Automation
  ActionType,
  BrowserAction,

  // MCP JSON-RPC Protocol
  McpToolCallRequest,
  McpToolCallResponse,
  McpToolDefinition,
  McpToolListResponse,
  McpContentItem,

  // Interactive Components
  ButtonDescriptor,
  ButtonGroupComponent,
  ConfirmationCardComponent,
  InteractiveComponent,

  // Chat Messages
  ChatMessage,

  // WebSocket Protocol
  ServerEvent,
  ClientEvent,

  // Agent Status
  AgentStatus,
  AgentStatusState,

  // Component Props
  AgentChatProps,
} from './types';

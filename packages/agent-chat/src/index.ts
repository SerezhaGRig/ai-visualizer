/* ------------------------------------------------------------------ */
/*  @your-org/agent-chat  ·  Library Entry Point                      */
/* ------------------------------------------------------------------ */

// ── Styles (consumers import separately: '@your-org/agent-chat/styles.css') ──
// We do NOT import styles here to let consumers control when/how CSS is loaded.

// ── Components ───────────────────────────────────────────────────────
export { AgentChat } from './components/AgentChat';
export { InteractiveWidget } from './components/InteractiveWidget';

// ── Hooks ────────────────────────────────────────────────────────────
export { useChatSession } from './hooks/useChatSession';

// ── Types ────────────────────────────────────────────────────────────
export type {
  // Browser Automation
  ActionType,
  BrowserAction,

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

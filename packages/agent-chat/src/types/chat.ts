/* ------------------------------------------------------------------ */
/*  @your-org/agent-chat  ·  Chat Message Types                       */
/* ------------------------------------------------------------------ */

import type { McpToolCallRequest } from '@sg-org/dom-driver';

// ── Interactive Components ───────────────────────────────────────────

export interface ButtonDescriptor {
  label: string;
  action_id: string;
  style?: 'primary' | 'secondary' | 'danger';
}

export interface ButtonGroupComponent {
  type: 'button_group';
  id: string;
  disabled?: boolean;
  buttons: ButtonDescriptor[];
}

export interface SelectableActionItem {
  id: string;
  description: string;
  selected?: boolean;
}

export interface ConfirmationCardComponent {
  type: 'confirmation_card';
  id: string;
  title: string;
  description?: string;
  items?: SelectableActionItem[];
  selection_mode?: 'none' | 'single' | 'multiple';
  preview_data?: Record<string, string>;
  status?: 'pending' | 'confirmed' | 'cancelled';
  actions: {
    confirm: { label: string; action_id: string };
    cancel: { label: string; action_id: string };
  };
}

export interface ToastComponent {
  type: 'toast';
  id: string;
  message: string;
  action?: {
    label: string;
    target_selector?: string;
  };
}

export type InteractiveComponent =
  ButtonGroupComponent | ConfirmationCardComponent | ToastComponent;

// ── Chat Messages ────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  created_at: string;
  interactive_components?: InteractiveComponent[];
  /** MCP-style JSON-RPC tool call requests to be executed by a client driver */
  tool_requests?: McpToolCallRequest[];
  isHidden?: boolean;
}

// ── Agent Status ─────────────────────────────────────────────────────

export type AgentStatus = 'idle' | 'typing' | 'running_browser' | 'running_tools';

export interface AgentStatusState {
  status: AgentStatus;
  detail?: string;
}

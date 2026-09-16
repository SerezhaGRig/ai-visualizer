/* ------------------------------------------------------------------ */
/*  @your-org/agent-chat  ·  Data Contracts & TypeScript Types        */
/* ------------------------------------------------------------------ */

// ── Browser Automation ───────────────────────────────────────────────

export type ActionType =
  | "navigate"
  | "click"
  | "fill"
  | "select"
  | "check"
  | "uncheck"
  | "press_key"
  | "scroll"
  | "wait"
  | "explore_dom"
  | "take_screenshot";

export interface BrowserAction {
  action: ActionType;
  selector?: string;
  url?: string;
  text?: string;
  value?: string;
  key?: string;
  wait_until?: "load" | "domcontentloaded" | "networkidle0";
  wait_for_navigation?: boolean;
  clear_first?: boolean;
  direction?: "up" | "down";
  amount?: number;
  timeout_ms?: number;
}

// ── Interactive Components ───────────────────────────────────────────

export interface ButtonDescriptor {
  label: string;
  action_id: string;
  style?: "primary" | "secondary" | "danger";
}

export interface ButtonGroupComponent {
  type: "button_group";
  id: string;
  disabled?: boolean;
  buttons: ButtonDescriptor[];
}

export interface ConfirmationCardComponent {
  type: "confirmation_card";
  id: string;
  title: string;
  description?: string;
  preview_data?: Record<string, string>;
  status?: "pending" | "confirmed" | "cancelled";
  actions: {
    confirm: { label: string; action_id: string };
    cancel: { label: string; action_id: string };
  };
}

export type InteractiveComponent = ButtonGroupComponent | ConfirmationCardComponent;

// ── Chat Messages ────────────────────────────────────────────────────

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  created_at: string;
  interactive_components?: InteractiveComponent[];
  browser_actions?: BrowserAction[];
}

// ── WebSocket Protocol ───────────────────────────────────────────────

export type ServerEvent =
  | { type: "message.created"; payload: ChatMessage }
  | { type: "message.updated"; payload: Partial<ChatMessage> & { id: string } }
  | {
      type: "agent.status";
      payload: {
        status: "idle" | "typing" | "running_browser";
        detail?: string;
      };
    };

export type ClientEvent =
  | { type: "conversation.join"; payload: { conversation_id: string } }
  | { type: "chat.send"; payload: { conversation_id: string; text: string } }
  | {
      type: "interaction.submit";
      payload: {
        conversation_id: string;
        message_id: string;
        component_id: string;
        action_id: string;
      };
    }
  | {
      type: "action.result";
      payload: {
        conversation_id: string;
        message_id: string;
        results: any;
      };
    }
  | {
      type: "page.observed";
      payload: {
        conversation_id: string;
        elements: any[];
      };
    };

// ── Agent Status ─────────────────────────────────────────────────────

export type AgentStatus = "idle" | "typing" | "running_browser";

export interface AgentStatusState {
  status: AgentStatus;
  detail?: string;
}

// ── Component Props ──────────────────────────────────────────────────

export interface AgentChatProps {
  /** Active conversation identifier */
  conversationId: string;
  /** WebSocket endpoint (e.g. wss://api.example.com/ws) */
  wsUrl: string;
  /** REST endpoint for conversation history (e.g. https://api.example.com/conversations) */
  historyApiUrl: string;
  /** Optional bearer token appended as ?token= on WS and Authorization header on REST */
  authToken?: string;
  /** Input placeholder text */
  userPlaceholder?: string;
  /** Additional CSS class on the root container */
  className?: string;
  /** Fired when a message with browser_actions arrives or is approved */
  onBrowserActionsReceived?: (
    actions: BrowserAction[], 
    message: ChatMessage,
    sendResult: (results: any) => void
  ) => void;
  /** Override rendering of interactive components */
  renderCustomComponent?: (
    component: InteractiveComponent,
    helpers: { submit: (actionId: string) => void }
  ) => React.ReactNode;
  /** Automatically observe document mutations and sync with AI */
  enableDomObserver?: boolean;
  /** Request the host app to hide or show the chat widget (e.g. during actions) */
  onVisibilityRequest?: (visible: boolean) => void;
  /** Request the host app to restart the conversation / generate new ID */
  onRestart?: () => void;
  /** Request the host app to close the chat widget */
  onClose?: () => void;
}

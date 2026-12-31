/* ------------------------------------------------------------------ */
/*  @your-org/agent-chat  ·  Component Props                          */
/* ------------------------------------------------------------------ */

import type { McpToolCallRequest, McpToolCallResponse, ActionDefinition } from '@sg-org/dom-driver';
import type { InteractiveComponent } from './chat';

export interface AgentChatProps {
  /** Active conversation identifier */
  conversationId: string;
  /** WebSocket endpoint (e.g. wss://api.example.com/ws) */
  wsUrl: string;
  /** REST endpoint for conversation history (e.g. https://api.example.com/conversations) */
  historyApiUrl: string;
  /** Optional REST endpoint for handling voice dictation transcription (e.g. https://api.example.com/transcribe) */
  voiceApiUrl?: string;
  /** Optional bearer token appended as ?token= on WS and Authorization header on REST */
  authToken?: string;
  /** Input placeholder text */
  userPlaceholder?: string;
  /** Additional CSS class on the root container */
  className?: string;
  /** Fired when MCP tool call requests arrive for browser execution */
  onToolCallsReceived?: (
    requests: McpToolCallRequest[],
    sendResponse: (responses: McpToolCallResponse[]) => void,
  ) => void;
  /** Override rendering of interactive components */
  renderCustomComponent?: (
    component: InteractiveComponent,
    helpers: { submit: (actionId: string) => void },
  ) => React.ReactNode;
  /** Identifier for the backend bot configuration to apply */
  botId?: string;
  /** Enable browser automation capabilities */
  enableBrowserAutomation?: boolean;
  /** Automatically observe document mutations and sync with AI */
  enableDomObserver?: boolean;
  /** Registered actions the agent can invoke directly (optional, DOM fallback always works) */
  actions?: ActionDefinition[];
  /** Indicates if the chat widget is currently visible on screen */
  isVisible?: boolean;
  /** Request the host app to hide or show the chat widget (e.g. during actions) */
  onVisibilityRequest?: (visible: boolean) => void;
  /** Request the host app to restart the conversation / generate new ID */
  onRestart?: () => void;
  /** Request the host app to close the chat widget */
  onClose?: () => void;
  /** Enable verbose diagnostic console logging and log buffering */
  debug?: boolean;
}

/* ------------------------------------------------------------------ */
/*  @your-org/agent-chat  ·  WebSocket Protocol Types                 */
/* ------------------------------------------------------------------ */

import type {
  McpToolCallRequest,
  McpToolCallResponse,
  McpToolListResponse,
} from '@sg-org/dom-driver';
import type { AgentStatus, ChatMessage } from './chat';

export type ServerEvent =
  | { type: 'message.created'; payload: ChatMessage }
  | { type: 'message.updated'; payload: Partial<ChatMessage> & { id: string } }
  | {
      type: 'agent.status';
      payload: {
        status: AgentStatus;
        detail?: string;
      };
    }
  | {
      type: 'tools.execute';
      payload: { conversation_id: string; message_id: string; requests: McpToolCallRequest[] };
    }
  | { type: 'tools.list_request'; payload: { conversation_id: string } };

export type ClientEvent =
  | {
      type: 'conversation.join';
      payload: { conversation_id: string; capabilities?: string[]; bot_id?: string };
    }
  | { type: 'settings.update'; payload: { conversation_id: string; capabilities: string[] } }
  | { type: 'chat.send'; payload: { conversation_id: string; text: string } }
  | {
      type: 'interaction.submit';
      payload: {
        conversation_id: string;
        message_id: string;
        component_id: string;
        action_id: string;
        selected_items?: string[];
      };
    }
  | {
      type: 'tools.response';
      payload: { conversation_id: string; message_id: string; responses: McpToolCallResponse[] };
    }
  | {
      type: 'tools.list_response';
      payload: { conversation_id: string; response: McpToolListResponse };
    };

import { useCallback, useEffect, useRef } from 'react';
import type {
  AgentStatusState,
  ChatMessage,
  ClientEvent,
  InteractiveComponent,
  McpToolCallRequest,
  McpToolCallResponse,
  McpToolListResponse,
} from '../types';
import { useWebSocket } from './useWebSocket';
import { useMessageHandlers } from './useMessageHandlers';
import { useChatHistory } from './useChatHistory';
import { logger } from '../utils/logger';

export interface UseChatSessionOptions {
  conversationId: string;
  wsUrl: string;
  historyApiUrl: string;
  authToken?: string;
  capabilities?: string[];
  botId?: string;
  /** Fired when MCP tool call requests arrive for browser execution */
  onToolCallsReceived?: (
    requests: McpToolCallRequest[],
    sendResponse: (responses: McpToolCallResponse[]) => void,
  ) => void;

  /** Called when the backend requests a tools/list from the client */
  onToolsListRequest?: (conversationId: string) => void;
}

export interface UseChatSessionReturn {
  messages: ChatMessage[];
  agentStatus: AgentStatusState;
  isConnected: boolean;
  isLoadingHistory: boolean;
  sendMessage: (text: string) => void;
  submitInteraction: (
    messageId: string,
    componentId: string,
    actionId: string,
    selectedItems?: string[],
  ) => void;
  sendToolResponse: (messageId: string, responses: McpToolCallResponse[]) => void;

  sendToolListResponse: (response: McpToolListResponse) => void;
  updateCapabilities: (caps: string[]) => void;
}

export function useChatSession(options: UseChatSessionOptions): UseChatSessionReturn {
  const {
    conversationId,
    wsUrl,
    historyApiUrl,
    authToken,
    capabilities,
    botId,
    onToolCallsReceived,
    onToolsListRequest,
  } = options;

  const wsUrlWithToken = authToken ? `${wsUrl}?token=${encodeURIComponent(authToken)}` : wsUrl;
  const conversationIdRef = useRef(conversationId);
  useEffect(() => {
    conversationIdRef.current = conversationId;
  }, [conversationId]);

  // Ref to hold wsSend for tool callbacks before useWebSocket completes initialization
  const wsSendRef = useRef<(event: ClientEvent) => void>(() => {});

  const sendToolResponse = useCallback((messageId: string, responses: McpToolCallResponse[]) => {
    wsSendRef.current({
      type: 'tools.response',
      payload: { conversation_id: conversationIdRef.current, message_id: messageId, responses },
    });
  }, []);

  // -- Event Handlers & State --
  const {
    messages,
    setMessages,
    agentStatus,
    setAgentStatus,
    handleServerEvent,
    addOptimisticMessage,
  } = useMessageHandlers({
    conversationId,
    onToolCallsReceived,
    sendToolResponse,
    onToolsListRequest,
  });

  // -- WebSocket Connection --
  const { isConnected, wsSend } = useWebSocket({
    url: wsUrlWithToken,

    onMessage: handleServerEvent,
    onConnect: () => {
      logger.info(
        'Session',
        `🤝 Joining conversation [${conversationIdRef.current}] with capabilities: [${(capabilities || []).join(', ')}]`,
      );
      wsSend({
        type: 'conversation.join',
        payload: { conversation_id: conversationIdRef.current, capabilities, bot_id: botId },
      });
    },
    onDisconnect: () => {
      setAgentStatus({ status: 'idle' });
    },
  });

  // Keep backend updated if the conversation ID changes while already connected
  useEffect(() => {
    if (isConnected) {
      logger.info('Session', `🔄 Conversation ID switched to [${conversationId}] while connected`);
      wsSend({
        type: 'conversation.join',
        payload: { conversation_id: conversationId, capabilities, bot_id: botId },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationId, isConnected]); // intentional: don't re-run if capabilities change here (updateCapabilities handles that)

  // -- Fetch REST History --
  const { isLoadingHistory } = useChatHistory({
    conversationId,
    historyApiUrl,
    authToken,
    setMessages,
    setAgentStatus,
  });

  // -- Public Methods --
  const sendMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      logger.info(
        'Session',
        `💬 Sending message: "${trimmed.slice(0, 60)}${trimmed.length > 60 ? '...' : ''}"`,
      );

      const optimisticMsg: ChatMessage = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        role: 'user',
        content: trimmed,
        created_at: new Date().toISOString(),
      };

      addOptimisticMessage(optimisticMsg);
      setAgentStatus({ status: 'typing' });

      wsSend({
        type: 'chat.send',
        payload: { conversation_id: conversationIdRef.current, text: trimmed },
      });
    },
    [wsSend, addOptimisticMessage, setAgentStatus],
  );

  const submitInteraction = useCallback(
    (messageId: string, componentId: string, actionId: string, selectedItems?: string[]) => {
      logger.info('UI', `👆 Interactive submission: [${componentId}] -> "${actionId}"`, {
        messageId,
        selectedItems,
      });

      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId || !m.interactive_components) return m;
          return {
            ...m,
            interactive_components: m.interactive_components.map((comp): InteractiveComponent => {
              if (comp.id !== componentId) return comp;
              if (comp.type === 'button_group') return { ...comp, disabled: true };
              if (comp.type === 'confirmation_card') {
                const isConfirm = comp.actions.confirm.action_id === actionId;

                // Optimistically update items selected state if selectedItems provided
                const updatedItems = comp.items?.map((item) => ({
                  ...item,
                  selected: selectedItems ? selectedItems.includes(item.id) : item.selected,
                }));

                return {
                  ...comp,
                  status: isConfirm ? 'confirmed' : 'cancelled',
                  items: updatedItems,
                };
              }
              return comp;
            }),
          };
        }),
      );

      wsSend({
        type: 'interaction.submit',
        payload: {
          conversation_id: conversationIdRef.current,
          message_id: messageId,
          component_id: componentId,
          action_id: actionId,
          selected_items: selectedItems,
        },
      });
    },
    [wsSend, setMessages],
  );

  useEffect(() => {
    wsSendRef.current = wsSend;
  }, [wsSend]);

  const sendToolListResponse = useCallback(
    (response: McpToolListResponse) => {
      logger.debug('MCP', `Sending tools.list_response with ${response.result.tools.length} tools`);
      wsSend({
        type: 'tools.list_response',
        payload: { conversation_id: conversationIdRef.current, response },
      });
    },
    [wsSend],
  );

  const updateCapabilities = useCallback(
    (caps: string[]) => {
      logger.info('Session', `Updating capabilities: [${caps.join(', ')}]`);
      wsSend({
        type: 'settings.update',
        payload: { conversation_id: conversationIdRef.current, capabilities: caps },
      });
    },
    [wsSend],
  );

  return {
    messages,
    agentStatus,
    isConnected,
    isLoadingHistory,
    sendMessage,
    submitInteraction,
    sendToolResponse,

    sendToolListResponse,
    updateCapabilities,
  };
}

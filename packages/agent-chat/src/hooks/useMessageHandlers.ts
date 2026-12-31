import { useCallback, useRef, useState, useEffect } from 'react';
import type {
  AgentStatusState,
  ChatMessage,
  ServerEvent,
  McpToolCallRequest,
  McpToolCallResponse,
} from '../types';
import { logger } from '../utils/logger';

export interface UseMessageHandlersOptions {
  conversationId: string;
  onToolCallsReceived?: (
    requests: McpToolCallRequest[],
    sendResponse: (responses: McpToolCallResponse[]) => void,
  ) => void;
  sendToolResponse?: (messageId: string, responses: McpToolCallResponse[]) => void;
  onToolsListRequest?: (conversationId: string) => void;
}

export function useMessageHandlers(options: UseMessageHandlersOptions) {
  const { conversationId, onToolCallsReceived, sendToolResponse, onToolsListRequest } = options;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [agentStatus, setAgentStatus] = useState<AgentStatusState>({ status: 'idle' });

  const messagesRef = useRef<ChatMessage[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const conversationIdRef = useRef(conversationId);
  const onToolCallsRef = useRef(onToolCallsReceived);
  const sendToolResponseRef = useRef(sendToolResponse);

  const onToolsListRequestRef = useRef(onToolsListRequest);

  useEffect(() => {
    conversationIdRef.current = conversationId;
  }, [conversationId]);
  useEffect(() => {
    onToolCallsRef.current = onToolCallsReceived;
  }, [onToolCallsReceived]);
  useEffect(() => {
    sendToolResponseRef.current = sendToolResponse;
  }, [sendToolResponse]);

  useEffect(() => {
    onToolsListRequestRef.current = onToolsListRequest;
  }, [onToolsListRequest]);

  const handleServerEvent = useCallback((event: ServerEvent) => {
    switch (event.type) {
      case 'message.created': {
        const newMsg = event.payload;
        logger.info(
          'Session',
          `📨 New message [${newMsg.role}]: "${newMsg.content.slice(0, 60)}${newMsg.content.length > 60 ? '...' : ''}"`,
          newMsg,
        );
        setMessages((prev) => {
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
        break;
      }
      case 'message.updated': {
        const patch = event.payload;
        logger.debug('Session', `🔄 Message updated [${patch.id}]`, patch);
        setMessages((prev) => {
          return prev.map((m) => {
            if (m.id !== patch.id) return m;
            return { ...m, ...patch };
          });
        });

        break;
      }
      case 'agent.status':
        logger.debug(
          'Session',
          `Status: ${event.payload.status}${event.payload.detail ? ` (${event.payload.detail})` : ''}`,
        );
        setAgentStatus(event.payload);
        break;
      case 'tools.execute': {
        // MCP-style tool execution: route requests to the registered handler
        const { message_id, requests } = event.payload;
        logger.info(
          'MCP',
          `🛠️ Executing ${requests.length} tools: ${requests.map((r) => r.params?.name).join(', ')}`,
          { message_id, requests },
        );

        if (onToolCallsRef.current && sendToolResponseRef.current) {
          onToolCallsRef.current(requests, (responses) => {
            const currentMsgs = messagesRef.current;
            const msgIdx = currentMsgs.findIndex((m) => m.id === message_id);
            if (msgIdx !== -1) {
              const hasNewerUser = currentMsgs.slice(msgIdx + 1).some((m) => m.role === 'user');
              if (hasNewerUser) {
                logger.info(
                  'MCP',
                  `Dropping tool response for message_id: ${message_id} because a newer user message was sent`,
                );
                return;
              }
            }

            logger.info(
              'MCP',
              `↩️ Dispatching ${responses.length} tool responses to server for message_id: ${message_id}`,
              responses,
            );
            sendToolResponseRef.current!(message_id, responses);
          });
        } else {
          logger.error('MCP', `Cannot execute tools! Missing tool handler in agent-chat`, {
            hasOnToolCalls: Boolean(onToolCallsRef.current),
            hasSendToolResponse: Boolean(sendToolResponseRef.current),
          });
        }
        break;
      }
      case 'tools.list_request': {
        // Backend is asking for our available tools
        const { conversation_id } = event.payload;
        logger.debug('MCP', `Received tools.list_request for conversation: ${conversation_id}`);
        if (onToolsListRequestRef.current) {
          onToolsListRequestRef.current(conversation_id);
        }
        break;
      }
    }
  }, []);

  const addOptimisticMessage = useCallback((msg: ChatMessage) => {
    setMessages((prev) => [...prev, msg]);
  }, []);

  return {
    messages,
    setMessages,
    agentStatus,
    setAgentStatus,
    handleServerEvent,
    addOptimisticMessage,
  };
}

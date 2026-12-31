import { useEffect, useState } from 'react';
import type { AgentStatusState, ChatMessage } from '../types';
import { logger } from '../utils/logger';

interface UseChatHistoryOptions {
  conversationId: string;
  historyApiUrl: string;
  authToken?: string;
  setMessages: (messages: ChatMessage[]) => void;
  setAgentStatus: (status: AgentStatusState) => void;
}

export function useChatHistory({
  conversationId,
  historyApiUrl,
  authToken,
  setMessages,
  setAgentStatus,
}: UseChatHistoryOptions) {
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function fetchHistory() {
      setIsLoadingHistory(true);
      setMessages([]);
      setAgentStatus({ status: 'idle' });

      try {
        const headers: HeadersInit = { 'Content-Type': 'application/json' };
        if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

        logger.debug('Session', `Fetching history for conversation [${conversationId}]...`);
        const response = await fetch(`${historyApiUrl}/${conversationId}/messages`, { headers });

        if (!response.ok) {
          throw new Error(`History fetch failed: ${response.status} ${response.statusText}`);
        }

        const data: ChatMessage[] = await response.json();

        if (!cancelled) {
          logger.info(
            'Session',
            `Loaded ${data.length} messages from history for [${conversationId}]`,
          );
          setMessages(data);
        }
      } catch (err: unknown) {
        logger.warn('Session', `Failed to fetch history for [${conversationId}]:`, err);
      } finally {
        if (!cancelled) setIsLoadingHistory(false);
      }
    }

    fetchHistory();

    return () => {
      cancelled = true;
    };
  }, [conversationId, historyApiUrl, authToken, setMessages, setAgentStatus]);

  return { isLoadingHistory };
}

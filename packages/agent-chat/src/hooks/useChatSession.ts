import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AgentStatusState,
  BrowserAction,
  ChatMessage,
  ClientEvent,
  InteractiveComponent,
  ServerEvent,
} from '../types';

/* ------------------------------------------------------------------ */
/*  Configuration                                                      */
/* ------------------------------------------------------------------ */

interface UseChatSessionOptions {
  conversationId: string;
  wsUrl: string;
  historyApiUrl: string;
  authToken?: string;
  onBrowserActionsReceived?: (
    actions: BrowserAction[], 
    message: ChatMessage,
    sendResult: (results: any) => void
  ) => void;
}

interface UseChatSessionReturn {
  messages: ChatMessage[];
  agentStatus: AgentStatusState;
  isConnected: boolean;
  isLoadingHistory: boolean;
  sendMessage: (text: string) => void;
  submitInteraction: (messageId: string, componentId: string, actionId: string) => void;
  sendActionResult: (messageId: string, results: any) => void;
  sendPageObservation: (elements: any[]) => void;
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */

const INITIAL_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const BACKOFF_MULTIPLIER = 2;

/* ------------------------------------------------------------------ */
/*  Hook                                                               */
/* ------------------------------------------------------------------ */

export function useChatSession(options: UseChatSessionOptions): UseChatSessionReturn {
  const {
    conversationId,
    wsUrl,
    historyApiUrl,
    authToken,
    onBrowserActionsReceived,
  } = options;

  // ── State ────────────────────────────────────────────────────────
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [agentStatus, setAgentStatus] = useState<AgentStatusState>({ status: 'idle' });
  const [isConnected, setIsConnected] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);

  // ── Refs for stable callbacks ────────────────────────────────────
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectDelayRef = useRef(INITIAL_RECONNECT_DELAY_MS);
  const mountedRef = useRef(true);
  const conversationIdRef = useRef(conversationId);
  const onBrowserActionsRef = useRef(onBrowserActionsReceived);

  // Keep refs in sync
  useEffect(() => { conversationIdRef.current = conversationId; }, [conversationId]);
  useEffect(() => { onBrowserActionsRef.current = onBrowserActionsReceived; }, [onBrowserActionsReceived]);

  // ── Send helper ──────────────────────────────────────────────────
  const wsSend = useCallback((event: ClientEvent) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(event));
    }
  }, []);

  // ── Apply browser-actions callback ───────────────────────────────
  const maybeTriggerBrowserActions = useCallback((msg: ChatMessage) => {
    if (msg.browser_actions && msg.browser_actions.length > 0 && onBrowserActionsRef.current) {
      onBrowserActionsRef.current(msg.browser_actions, msg, (results) => {
        wsSend({
          type: 'action.result',
          payload: {
            conversation_id: conversationIdRef.current,
            message_id: msg.id,
            results,
          },
        });
      });
    }
  }, [wsSend]);

  // ── Message handlers ─────────────────────────────────────────────
  const handleServerEvent = useCallback((event: ServerEvent) => {
    switch (event.type) {
      case 'message.created': {
        const newMsg = event.payload;
        setMessages((prev) => {
          // Deduplicate by id
          if (prev.some((m) => m.id === newMsg.id)) return prev;
          return [...prev, newMsg];
        });
        maybeTriggerBrowserActions(newMsg);
        break;
      }

      case 'message.updated': {
        const patch = event.payload;
        let updatedMsg: ChatMessage | null = null;
        
        setMessages((prev) =>
          prev.map((m) => {
            if (m.id !== patch.id) return m;
            const updated = { ...m, ...patch };
            if (patch.browser_actions && patch.browser_actions.length > 0) {
              updatedMsg = updated;
            }
            return updated;
          })
        );
        
        if (updatedMsg) {
          // Delay side effect to escape state updater phase
          setTimeout(() => maybeTriggerBrowserActions(updatedMsg!), 0);
        }
        break;
      }

      case 'agent.status':
        setAgentStatus(event.payload);
        break;
    }
  }, [maybeTriggerBrowserActions]);

  // ── WebSocket connection ─────────────────────────────────────────
  const connect = useCallback(() => {
    if (!mountedRef.current) return;

    // Clean up any existing connection
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onclose = null;
      wsRef.current.onmessage = null;
      wsRef.current.onerror = null;
      if (wsRef.current.readyState === WebSocket.OPEN || wsRef.current.readyState === WebSocket.CONNECTING) {
        wsRef.current.close();
      }
    }

    // Build URL with optional token
    const url = authToken ? `${wsUrl}?token=${encodeURIComponent(authToken)}` : wsUrl;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!mountedRef.current) return;
      setIsConnected(true);
      reconnectDelayRef.current = INITIAL_RECONNECT_DELAY_MS;

      // Join conversation
      wsSend({
        type: 'conversation.join',
        payload: { conversation_id: conversationIdRef.current },
      });
    };

    ws.onmessage = (event: MessageEvent) => {
      if (!mountedRef.current) return;
      try {
        const serverEvent = JSON.parse(event.data as string) as ServerEvent;
        handleServerEvent(serverEvent);
      } catch {
        console.warn('[agent-chat] Failed to parse server event:', event.data);
      }
    };

    ws.onerror = (event) => {
      console.error('[agent-chat] WebSocket error:', event);
    };

    ws.onclose = () => {
      if (!mountedRef.current) return;
      setIsConnected(false);
      setAgentStatus({ status: 'idle' });

      // Reconnect with exponential backoff
      const delay = reconnectDelayRef.current;
      reconnectDelayRef.current = Math.min(delay * BACKOFF_MULTIPLIER, MAX_RECONNECT_DELAY_MS);

      reconnectTimerRef.current = setTimeout(() => {
        if (mountedRef.current) connect();
      }, delay);
    };
  }, [wsUrl, authToken, wsSend, handleServerEvent]);

  // ── REST: Fetch history ──────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function fetchHistory() {
      setIsLoadingHistory(true);
      setMessages([]);
      setAgentStatus({ status: 'idle' });

      try {
        const headers: HeadersInit = { 'Content-Type': 'application/json' };
        if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

        const response = await fetch(`${historyApiUrl}/${conversationId}/messages`, { headers });

        if (!response.ok) {
          throw new Error(`History fetch failed: ${response.status} ${response.statusText}`);
        }

        const data: ChatMessage[] = await response.json();

        if (!cancelled) {
          setMessages(data);
        }
      } catch (err) {
        console.error('[agent-chat] Failed to fetch history:', err);
        // Continue with empty state — WS will bring in new messages
      } finally {
        if (!cancelled) setIsLoadingHistory(false);
      }
    }

    fetchHistory();

    return () => { cancelled = true; };
  }, [conversationId, historyApiUrl, authToken]);

  // ── WebSocket lifecycle ──────────────────────────────────────────
  useEffect(() => {
    mountedRef.current = true;
    connect();

    return () => {
      mountedRef.current = false;

      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      if (wsRef.current) {
        wsRef.current.onopen = null;
        wsRef.current.onclose = null;
        wsRef.current.onmessage = null;
        wsRef.current.onerror = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  // ── Reconnect on conversationId change ───────────────────────────
  useEffect(() => {
    // If already connected, re-join the new conversation
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsSend({
        type: 'conversation.join',
        payload: { conversation_id: conversationId },
      });
    }
  }, [conversationId, wsSend]);

  // ── Public API ───────────────────────────────────────────────────

  const sendMessage = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    // Optimistic local message
    const optimisticMsg: ChatMessage = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      role: 'user',
      content: trimmed,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimisticMsg]);

    wsSend({
      type: 'chat.send',
      payload: { conversation_id: conversationIdRef.current, text: trimmed },
    });
  }, [wsSend]);

  const submitInteraction = useCallback(
    (messageId: string, componentId: string, actionId: string) => {
      // Immediately disable the component locally
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== messageId || !m.interactive_components) return m;
          return {
            ...m,
            interactive_components: m.interactive_components.map(
              (comp): InteractiveComponent => {
                if (comp.id !== componentId) return comp;

                if (comp.type === 'button_group') {
                  return { ...comp, disabled: true };
                }

                if (comp.type === 'confirmation_card') {
                  const isConfirm = comp.actions.confirm.action_id === actionId;
                  return {
                    ...comp,
                    status: isConfirm ? 'confirmed' : 'cancelled',
                  };
                }

                return comp;
              }
            ),
          };
        })
      );

      wsSend({
        type: 'interaction.submit',
        payload: {
          conversation_id: conversationIdRef.current,
          message_id: messageId,
          component_id: componentId,
          action_id: actionId,
        },
      });
    },
    [wsSend]
  );

  const sendActionResult = useCallback((messageId: string, results: any) => {
    wsSend({
      type: 'action.result',
      payload: {
        conversation_id: conversationIdRef.current,
        message_id: messageId,
        results,
      },
    });
  }, [wsSend]);

  const sendPageObservation = useCallback((elements: any[]) => {
    wsSend({
      type: 'page.observed',
      payload: {
        conversation_id: conversationIdRef.current,
        elements,
      },
    });
  }, [wsSend]);

  return {
    messages,
    agentStatus,
    isConnected,
    isLoadingHistory,
    sendMessage,
    submitInteraction,
    sendActionResult,
    sendPageObservation,
  };
}

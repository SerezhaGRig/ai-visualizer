import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientEvent, ServerEvent } from '../types';
import { logger } from '../utils/logger';

const INITIAL_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 30_000;
const BACKOFF_MULTIPLIER = 2;

interface UseWebSocketOptions {
  url: string;
  onMessage: (event: ServerEvent) => void;
  onConnect: () => void;
  onDisconnect: () => void;
}

export function useWebSocket({ url, onMessage, onConnect, onDisconnect }: UseWebSocketOptions) {
  const [isConnected, setIsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const mountedRef = useRef(true);
  const reconnectDelayRef = useRef(INITIAL_RECONNECT_DELAY_MS);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onMessageRef = useRef(onMessage);
  const onConnectRef = useRef(onConnect);
  const onDisconnectRef = useRef(onDisconnect);

  useEffect(() => {
    onMessageRef.current = onMessage;
  }, [onMessage]);
  useEffect(() => {
    onConnectRef.current = onConnect;
  }, [onConnect]);
  useEffect(() => {
    onDisconnectRef.current = onDisconnect;
  }, [onDisconnect]);

  const wsSend = useCallback((event: ClientEvent) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      logger.info('WS', `🚀 Sending [${event.type}]`, event);
      ws.send(JSON.stringify(event));
    } else {
      logger.warn(
        'WS',
        `⚠️ Cannot send [${event.type}], WS not open. ReadyState: ${ws?.readyState}`,
        event,
      );
    }
  }, []);

  const connect = useCallback(
    function connectFn() {
      if (!mountedRef.current) return;

      if (wsRef.current) {
        wsRef.current.onopen = null;
        wsRef.current.onclose = null;
        wsRef.current.onmessage = null;
        wsRef.current.onerror = null;
        if (
          wsRef.current.readyState === WebSocket.OPEN ||
          wsRef.current.readyState === WebSocket.CONNECTING
        ) {
          wsRef.current.close();
        }
      }

      const sanitizedUrl = url.replace(/([?&]token=)[^&]+/, '$1***');
      logger.debug('WS', `Connecting to WebSocket: ${sanitizedUrl}`);

      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!mountedRef.current) return;
        setIsConnected(true);
        reconnectDelayRef.current = INITIAL_RECONNECT_DELAY_MS;
        logger.info('WS', `✅ WebSocket connected`);
        onConnectRef.current();
      };

      ws.onmessage = (event: MessageEvent) => {
        if (!mountedRef.current) return;
        try {
          const serverEvent = JSON.parse(event.data as string) as ServerEvent;
          logger.info('WS', `📥 Received [${serverEvent.type}]`, serverEvent);
          onMessageRef.current(serverEvent);
        } catch (err: unknown) {
          logger.warn('WS', `Failed to parse server event:`, { raw: event.data, error: err });
        }
      };

      ws.onerror = (event) => {
        logger.error('WS', `WebSocket error`, event);
      };

      ws.onclose = () => {
        if (!mountedRef.current) return;
        setIsConnected(false);
        const delay = reconnectDelayRef.current;
        logger.warn('WS', `WebSocket closed. Reconnecting in ${delay}ms...`);
        onDisconnectRef.current();

        reconnectDelayRef.current = Math.min(delay * BACKOFF_MULTIPLIER, MAX_RECONNECT_DELAY_MS);

        reconnectTimerRef.current = setTimeout(() => {
          if (mountedRef.current) connectFn();
        }, delay);
      };
    },
    [url],
  );

  useEffect(() => {
    mountedRef.current = true;
    connect();

    return () => {
      mountedRef.current = false;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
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

  return { isConnected, wsSend };
}

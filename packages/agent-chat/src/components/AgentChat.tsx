import { useCallback, useEffect, useRef, useState, useMemo } from 'react';
import type {
  AgentChatProps,
  McpToolCallRequest,
  McpToolCallResponse,
  ToastComponent,
} from '../types';
import { useChatSession } from '../hooks/useChatSession';
import { useAgentActions } from '../hooks/useAgentActions';
import { McpOrchestrator } from '../mcp/McpOrchestrator';
import { useDomObserver } from '../hooks/useDomObserver';
import { cn } from '../utils/styling';
import { useAgentConfig } from '../context/AgentProvider';
import { MessageSkeleton } from './MessageSkeleton';
import { StatusIndicator } from './StatusIndicator';
import { EmptyState } from './EmptyState';
import { ConnectionBadge } from './ConnectionBadge';
import { MessageBubble } from './MessageBubble';
import { AgentChatInput } from './AgentChatInput';
import { AgentToast } from './AgentToast';
import { logger } from '../utils/logger';

export function AgentChat({
  conversationId,
  wsUrl,
  historyApiUrl,
  voiceApiUrl,
  authToken,
  userPlaceholder = 'Type a message…',
  className,
  onToolCallsReceived,
  renderCustomComponent,
  botId,
  enableBrowserAutomation,
  enableDomObserver,
  actions,
  isVisible,
  onVisibilityRequest,
  onRestart,
  onClose,
  debug,
}: AgentChatProps) {
  // ── Diagnostics / Debug ─────────────────────────────────────────
  useEffect(() => {
    if (debug !== undefined) {
      logger.setDebug(debug);
    }
  }, [debug]);

  // ── Action Registry ─────────────────────────────────────────────
  useAgentActions(actions ?? []);

  // ── MCP Orchestrator ────────────────────────────────────────────
  const orchestratorRef = useRef<McpOrchestrator | null>(null);
  if (!orchestratorRef.current) orchestratorRef.current = new McpOrchestrator();

  // ── Context Capabilities ─────────────────────────────────────────
  const { capabilities, setCapability } = useAgentConfig();

  // Register browser capability if enabled by props
  useEffect(() => {
    if (enableBrowserAutomation !== undefined) {
      setCapability('browser', enableBrowserAutomation);
    }
  }, [enableBrowserAutomation, setCapability]);

  // Clean up cursor elements and data-ai-id attributes on unmount
  useEffect(() => {
    return () => {
      orchestratorRef.current?.destroy();
    };
  }, []);

  // ── MCP Tool Calls Handler ──────────────────────────────────────
  const handleToolCalls = useCallback(
    async (
      requests: McpToolCallRequest[],
      sendResponse: (responses: McpToolCallResponse[]) => void,
    ) => {
      if (onToolCallsReceived) {
        return onToolCallsReceived(requests, sendResponse);
      }
      logger.info(
        'MCP',
        `Executing MCP tool calls: ${requests.map((r) => r.params.name).join(', ')}`,
        requests,
      );

      try {
        const responses = await orchestratorRef.current!.handleToolCalls(requests, {
          capabilities,
          onVisibilityRequest,
        });
        logger.info('MCP', `Sending ${responses.length} tool responses to server`, responses);
        sendResponse(responses);
      } catch (err: unknown) {
        logger.error('MCP', 'Fatal error executing MCP tool calls:', err);
        const errorResponses: McpToolCallResponse[] = requests.map((r) => ({
          jsonrpc: '2.0' as const,
          id: r.id,
          error: { code: -32000, message: String(err) },
        }));
        sendResponse(errorResponses);
      }
    },
    [onToolCallsReceived, onVisibilityRequest, capabilities],
  );

  // ── tools/list Handler ──────────────────────────────────────────
  const handleToolsListRequestRef = useRef<() => void>(() => {});
  const handleToolsListRequest = useCallback(() => {
    handleToolsListRequestRef.current();
  }, []);

  const {
    messages,
    agentStatus,
    isConnected,
    isLoadingHistory,
    sendMessage,
    submitInteraction,
    sendToolListResponse,
    updateCapabilities,
  } = useChatSession({
    conversationId,
    wsUrl,
    historyApiUrl,
    authToken,
    capabilities,
    botId,
    onToolCallsReceived: handleToolCalls,
    onToolsListRequest: handleToolsListRequest,
  });

  useEffect(() => {
    handleToolsListRequestRef.current = () => {
      const listResponse = orchestratorRef.current!.getToolList(`tools-list-${Date.now()}`);
      sendToolListResponse(listResponse);
    };
  }, [sendToolListResponse]);

  // Keep backend updated if capabilities change mid-session
  useEffect(() => {
    if (isConnected) {
      updateCapabilities(capabilities);
    }
  }, [capabilities, isConnected, updateCapabilities]);

  const [input, setInput] = useState(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        return sessionStorage.getItem(`agent_chat_draft_${conversationId}`) || '';
      } catch {
        return '';
      }
    }
    return '';
  });

  // Sync draft to sessionStorage whenever user types
  useEffect(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        if (input) {
          sessionStorage.setItem(`agent_chat_draft_${conversationId}`, input);
        } else {
          sessionStorage.removeItem(`agent_chat_draft_${conversationId}`);
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [input, conversationId]);

  // Load draft when conversationId changes
  useEffect(() => {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      try {
        const draft = sessionStorage.getItem(`agent_chat_draft_${conversationId}`) || '';
        setInput(draft);
      } catch {
        setInput('');
      }
    }
  }, [conversationId]);

  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // ── Toast Management ───────────────────────────────────────────
  const [dismissedToastIds, setDismissedToastIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    setDismissedToastIds(new Set());
  }, [conversationId]);

  const latestToast = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.role === 'user') return null; // Implicit dismiss

      const toast = msg.interactive_components?.find((c) => c.type === 'toast') as
        ToastComponent | undefined;
      if (toast && !dismissedToastIds.has(toast.id)) {
        return toast;
      }
    }
    return null;
  }, [messages, dismissedToastIds]);

  const handleViewToast = useCallback(
    (toast: ToastComponent) => {
      if (onClose) onClose();
      setTimeout(() => {
        if (toast.action?.target_selector) {
          const el = document.querySelector(toast.action.target_selector);
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 300);
      setDismissedToastIds((prev) => new Set(prev).add(toast.id));
    },
    [onClose],
  );

  const handleDismissToast = useCallback((toastId: string) => {
    setDismissedToastIds((prev) => new Set(prev).add(toastId));
  }, []);

  // ── Auto-scroll ────────────────────────────────────────────────
  // Scroll only the messages container. `scrollIntoView` also scrolls every
  // scrollable ancestor (incl. the host page), which makes the page jump on mobile.
  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
  }, [messages, agentStatus.status]);

  // ── DOM Observer ───────────────────────────────────────────────
  useDomObserver({
    enabled: enableDomObserver,
    onObserve: () => {}, // We don't use this directly anymore, but required by type
  });

  const handleSubmit = useCallback(
    (e?: React.FormEvent, overrideText?: string) => {
      e?.preventDefault();
      const textToSend = overrideText !== undefined ? overrideText : input;
      if (!textToSend.trim()) return;
      sendMessage(textToSend);
      setInput('');
      if (typeof window !== 'undefined' && window.sessionStorage) {
        try {
          sessionStorage.removeItem(`agent_chat_draft_${conversationId}`);
        } catch {
          // Ignore
        }
      }
    },
    [input, sendMessage, conversationId],
  );

  return (
    <div
      className={cn(
        'ac-flex ac-flex-col ac-relative ac-h-full ac-bg-[#0c0c14] ac-text-slate-100 ac-font-sans ac-overflow-hidden ac-rounded-2xl ac-border ac-border-white/[0.06]',
        className,
      )}
      id="agent-chat-root"
      onKeyDown={(e) => e.stopPropagation()}
      onKeyUp={(e) => e.stopPropagation()}
      onKeyPress={(e) => e.stopPropagation()}
    >
      {/* ── Toast Singleton ──────────────────────── */}
      {latestToast && (
        <div className="ac-absolute ac-top-6 ac-left-1/2 -ac-translate-x-1/2 ac-z-50 ac-flex">
          <AgentToast
            component={latestToast}
            onView={() => handleViewToast(latestToast)}
            onDismiss={() => handleDismissToast(latestToast.id)}
          />
        </div>
      )}
      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="ac-header ac-flex ac-items-center ac-justify-between ac-gap-2 ac-px-5 ac-py-3.5 ac-border-b ac-border-white/[0.06] ac-bg-white/[0.02]">
        <div className="ac-flex ac-items-center ac-gap-3 ac-min-w-0">
          <div className="ac-w-8 ac-h-8 ac-rounded-lg ac-bg-gradient-to-br ac-from-violet-500 ac-to-blue-600 ac-flex ac-items-center ac-justify-center ac-shrink-0">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div className="ac-min-w-0">
            <h2 className="ac-text-sm ac-font-semibold ac-text-slate-100">Agent Chat</h2>
            <p className="ac-header-subtitle ac-text-[10px] ac-text-slate-500 ac-font-mono ac-truncate ac-max-w-[180px]">
              {conversationId}
            </p>
          </div>
        </div>
        <div className="ac-flex ac-items-center ac-gap-2 ac-shrink-0">
          {onRestart && (
            <button
              type="button"
              onClick={onRestart}
              className="ac-icon-btn ac-p-1.5 ac-text-white/50 hover:ac-text-white hover:ac-bg-white/10 ac-rounded-md ac-transition-colors"
              title="Restart Conversation"
              aria-label="Restart conversation"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
                <path d="M3 3v5h5"></path>
              </svg>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="ac-icon-btn ac-p-1.5 ac-text-white/50 hover:ac-text-white hover:ac-bg-white/10 ac-rounded-md ac-transition-colors"
              title="Close Chat"
              aria-label="Close chat"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          )}
          <ConnectionBadge connected={isConnected} />
        </div>
      </header>

      {/* ── Messages ───────────────────────────────────────────── */}
      <div
        ref={messagesContainerRef}
        className="ac-messages ac-flex-1 ac-overflow-y-auto ac-px-4 ac-py-4 ac-space-y-4 ac-scroll-smooth"
        id="agent-chat-messages"
      >
        {isLoadingHistory ? (
          <MessageSkeleton />
        ) : messages.length === 0 ? (
          <EmptyState />
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              onInteraction={submitInteraction}
              renderCustomComponent={renderCustomComponent}
            />
          ))
        )}
        <StatusIndicator status={agentStatus.status} detail={agentStatus.detail} />
      </div>

      {/* ── Input ──────────────────────────────────────────────── */}
      <AgentChatInput
        input={input}
        setInput={setInput}
        onSubmit={handleSubmit}
        userPlaceholder={userPlaceholder}
        voiceApiUrl={voiceApiUrl}
        isVisible={isVisible}
      />
    </div>
  );
}

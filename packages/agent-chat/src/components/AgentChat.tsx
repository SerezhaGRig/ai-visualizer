import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import type { AgentChatProps, ChatMessage, InteractiveComponent } from '../types';
import { useChatSession } from '../hooks/useChatSession';
import { InteractiveWidget } from './InteractiveWidget';

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function cn(...classes: (string | false | undefined | null)[]): string {
  return classes.filter(Boolean).join(' ');
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

/** Skeleton loader shown during history fetch */
function MessageSkeleton() {
  return (
    <div className="ac-space-y-4 ac-py-4 ac-animate-pulse">
      {[0.6, 0.45, 0.7].map((width, i) => (
        <div key={i} className={cn('ac-flex', i % 2 === 0 ? 'ac-justify-start' : 'ac-justify-end')}>
          <div
            className="ac-h-10 ac-rounded-xl ac-bg-white/[0.06]"
            style={{ width: `${width * 100}%` }}
          />
        </div>
      ))}
    </div>
  );
}

/** Typing / status indicator */
function StatusIndicator({ status, detail }: { status: string; detail?: string }) {
  if (status === 'idle') return null;

  const labels: Record<string, string> = {
    typing: 'Agent is typing',
    running_browser: 'Running browser automation',
  };

  return (
    <div className="ac-flex ac-items-center ac-gap-2.5 ac-px-4 ac-py-2.5 ac-mx-1">
      {/* Animated dots */}
      <div className="ac-flex ac-gap-1">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="ac-w-1.5 ac-h-1.5 ac-rounded-full ac-bg-blue-400"
            style={{
              animation: 'ac-bounce 1.4s infinite ease-in-out both',
              animationDelay: `${i * 0.16}s`,
            }}
          />
        ))}
      </div>
      <span className="ac-text-xs ac-text-slate-400">
        {labels[status] ?? status}
        {detail && <span className="ac-text-slate-500"> · {detail}</span>}
      </span>
    </div>
  );
}

/** Empty state when no messages exist */
function EmptyState() {
  return (
    <div className="ac-flex ac-flex-col ac-items-center ac-justify-center ac-py-16 ac-text-center ac-select-none">
      <div className="ac-w-14 ac-h-14 ac-rounded-2xl ac-bg-gradient-to-br ac-from-blue-500/20 ac-to-violet-500/20 ac-flex ac-items-center ac-justify-center ac-mb-5">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="ac-text-blue-400">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      </div>
      <p className="ac-text-sm ac-font-medium ac-text-slate-300 ac-mb-1">No messages yet</p>
      <p className="ac-text-xs ac-text-slate-500">Start a conversation by typing a message below.</p>
    </div>
  );
}

/** Connection status badge */
function ConnectionBadge({ connected }: { connected: boolean }) {
  return (
    <div className="ac-flex ac-items-center ac-gap-1.5">
      <span
        className={cn(
          'ac-w-2 ac-h-2 ac-rounded-full ac-transition-colors ac-duration-500',
          connected ? 'ac-bg-emerald-400' : 'ac-bg-red-400 ac-animate-pulse'
        )}
      />
      <span className="ac-text-[10px] ac-uppercase ac-tracking-widest ac-text-slate-500 ac-font-medium">
        {connected ? 'Connected' : 'Reconnecting…'}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Single Message Bubble                                              */
/* ------------------------------------------------------------------ */

interface MessageBubbleProps {
  message: ChatMessage;
  onInteraction: (messageId: string, componentId: string, actionId: string) => void;
  renderCustomComponent?: AgentChatProps['renderCustomComponent'];
}

function MessageBubble({ message, onInteraction, renderCustomComponent }: MessageBubbleProps) {
  const isUser = message.role === 'user';
  const isSystem = message.role === 'system';

  const handleComponentSubmit = useCallback(
    (component: InteractiveComponent) => (actionId: string) => {
      onInteraction(message.id, component.id, actionId);
    },
    [message.id, onInteraction]
  );

  if (isSystem) {
    return (
      <div className="ac-flex ac-justify-center ac-py-2">
        <div className="ac-px-4 ac-py-1.5 ac-rounded-full ac-bg-white/[0.04] ac-border ac-border-white/5 ac-text-xs ac-text-slate-400">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className={cn('ac-flex ac-gap-3 ac-group', isUser ? 'ac-justify-end' : 'ac-justify-start')}>
      {/* Avatar (assistant only) */}
      {!isUser && (
        <div className="ac-w-8 ac-h-8 ac-rounded-lg ac-bg-gradient-to-br ac-from-violet-500/30 ac-to-blue-500/30 ac-flex ac-items-center ac-justify-center ac-shrink-0 ac-mt-1">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="ac-text-violet-300">
            <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1.27A7 7 0 0 1 7.27 19H6a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
          </svg>
        </div>
      )}

      <div className={cn('ac-max-w-[80%] ac-min-w-0', isUser ? 'ac-order-first' : '')}>
        {/* Bubble */}
        <div
          className={cn(
            'ac-rounded-2xl ac-px-4 ac-py-3 ac-text-sm ac-leading-relaxed ac-break-words',
            isUser
              ? 'ac-bg-blue-600 ac-text-white ac-rounded-br-md'
              : 'ac-bg-white/[0.06] ac-text-slate-200 ac-border ac-border-white/[0.06] ac-rounded-bl-md'
          )}
        >
          {/* Render content with basic newline support */}
          {message.content.split('\n').map((line, i) => (
            <React.Fragment key={i}>
              {i > 0 && <br />}
              {line}
            </React.Fragment>
          ))}
        </div>

        {/* Interactive components */}
        {message.interactive_components?.map((comp) => {
          if (renderCustomComponent) {
            const submit = handleComponentSubmit(comp);
            const custom = renderCustomComponent(comp, { submit });
            if (custom !== undefined && custom !== null) return <React.Fragment key={comp.id}>{custom}</React.Fragment>;
          }
          return (
            <InteractiveWidget
              key={comp.id}
              component={comp}
              onSubmit={handleComponentSubmit(comp)}
            />
          );
        })}

        {/* Browser actions badge */}
        {message.browser_actions && message.browser_actions.length > 0 && (
          <div className="ac-mt-2 ac-flex ac-items-center ac-gap-1.5 ac-text-[11px] ac-text-amber-400/80">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
            {message.browser_actions.length} browser action{message.browser_actions.length !== 1 ? 's' : ''} dispatched
          </div>
        )}

        {/* Timestamp */}
        <p
          className={cn(
            'ac-text-[10px] ac-mt-1.5 ac-opacity-0 group-hover:ac-opacity-100 ac-transition-opacity ac-duration-300',
            isUser ? 'ac-text-right ac-text-blue-300/50' : 'ac-text-slate-500'
          )}
        >
          {formatTime(message.created_at)}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Main AgentChat Component                                           */
/* ------------------------------------------------------------------ */

export function AgentChat({
  conversationId,
  wsUrl,
  historyApiUrl,
  authToken,
  userPlaceholder = 'Type a message…',
  className,
  onBrowserActionsReceived,
  renderCustomComponent,
  enableDomObserver,
}: AgentChatProps) {
  const {
    messages,
    agentStatus,
    isConnected,
    isLoadingHistory,
    sendMessage,
    submitInteraction,
    sendPageObservation,
  } = useChatSession({
    conversationId,
    wsUrl,
    historyApiUrl,
    authToken,
    onBrowserActionsReceived,
  });

  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // ── Auto-scroll ────────────────────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, agentStatus.status]);

  // ── DOM Observer ───────────────────────────────────────────────
  useEffect(() => {
    if (!enableDomObserver) return;

    let timeoutId: ReturnType<typeof setTimeout>;

    const observer = new MutationObserver((mutations) => {
      // Ignore mutations within our own chat widget to avoid infinite loops
      const isSelfMutation = mutations.every(m => {
        let node = m.target as HTMLElement;
        while (node && node !== document.body) {
          if (node.id === 'agent-chat-root') return true;
          node = node.parentElement as HTMLElement;
        }
        return false;
      });

      if (isSelfMutation) return;

      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        // Extract interactive elements
        const interactiveEls = Array.from(document.querySelectorAll('button, a, input, h1, h2, h3'))
          .filter(el => {
            // Ignore elements inside the chat widget
            let node = el as HTMLElement;
            while (node && node !== document.body) {
              if (node.id === 'agent-chat-root') return false;
              node = node.parentElement as HTMLElement;
            }
            return true;
          })
          .map(el => {
            const text = el.textContent?.trim() || (el as HTMLInputElement).value || '';
            return {
              tag: el.tagName.toLowerCase(),
              text: text.substring(0, 100),
              id: el.id || undefined,
            };
          })
          .filter(el => el.text || el.id)
          .slice(0, 50);

        sendPageObservation(interactiveEls);
      }, 1000); // Debounce by 1s
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
      attributeFilter: ['class', 'style', 'value', 'checked']
    });

    return () => {
      observer.disconnect();
      clearTimeout(timeoutId);
    };
  }, [enableDomObserver, sendPageObservation]);

  // ── Submit handler ─────────────────────────────────────────────
  const handleSubmit = useCallback(
    (e?: FormEvent) => {
      e?.preventDefault();
      if (!input.trim()) return;
      sendMessage(input);
      setInput('');
      // Refocus input
      requestAnimationFrame(() => inputRef.current?.focus());
    },
    [input, sendMessage]
  );

  // ── Shift+Enter for newline, Enter for send ────────────────────
  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [handleSubmit]
  );

  // ── Auto-resize textarea ──────────────────────────────────────
  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    const textarea = e.target;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  }, []);

  return (
    <div
      className={cn(
        'ac-flex ac-flex-col ac-h-full ac-bg-[#0c0c14] ac-text-slate-100 ac-font-sans ac-overflow-hidden ac-rounded-2xl ac-border ac-border-white/[0.06]',
        className
      )}
      id="agent-chat-root"
    >
      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="ac-flex ac-items-center ac-justify-between ac-px-5 ac-py-3.5 ac-border-b ac-border-white/[0.06] ac-bg-white/[0.02]">
        <div className="ac-flex ac-items-center ac-gap-3">
          <div className="ac-w-8 ac-h-8 ac-rounded-lg ac-bg-gradient-to-br ac-from-violet-500 ac-to-blue-600 ac-flex ac-items-center ac-justify-center">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div>
            <h2 className="ac-text-sm ac-font-semibold ac-text-slate-100">Agent Chat</h2>
            <p className="ac-text-[10px] ac-text-slate-500 ac-font-mono ac-truncate ac-max-w-[180px]">
              {conversationId}
            </p>
          </div>
        </div>
        <ConnectionBadge connected={isConnected} />
      </header>

      {/* ── Messages ───────────────────────────────────────────── */}
      <div className="ac-flex-1 ac-overflow-y-auto ac-px-4 ac-py-4 ac-space-y-4 ac-scroll-smooth" id="agent-chat-messages">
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

        {/* Scroll anchor */}
        <div ref={messagesEndRef} />
      </div>

      {/* ── Input ──────────────────────────────────────────────── */}
      <form
        onSubmit={handleSubmit}
        className="ac-border-t ac-border-white/[0.06] ac-bg-white/[0.02] ac-px-4 ac-py-3"
        id="agent-chat-input-form"
      >
        <div className="ac-flex ac-items-end ac-gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder={userPlaceholder}
            rows={1}
            className={cn(
              'ac-flex-1 ac-resize-none ac-bg-white/[0.05] ac-border ac-border-white/[0.08] ac-rounded-xl',
              'ac-px-4 ac-py-3 ac-text-sm ac-text-slate-100 ac-placeholder-slate-500',
              'ac-outline-none focus:ac-border-blue-500/40 focus:ac-ring-1 focus:ac-ring-blue-500/20',
              'ac-transition-all ac-duration-200 ac-max-h-40 ac-scrollbar-thin'
            )}
            id="agent-chat-input"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className={cn(
              'ac-w-10 ac-h-10 ac-rounded-xl ac-flex ac-items-center ac-justify-center',
              'ac-transition-all ac-duration-200 ac-shrink-0',
              input.trim()
                ? 'ac-bg-blue-600 ac-text-white hover:ac-bg-blue-700 ac-shadow-sm hover:ac-shadow-md ac-cursor-pointer'
                : 'ac-bg-white/[0.05] ac-text-slate-600 ac-cursor-not-allowed'
            )}
            aria-label="Send message"
            id="agent-chat-send-btn"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </button>
        </div>
        <p className="ac-text-[10px] ac-text-slate-600 ac-mt-1.5 ac-text-center">
          Press Enter to send · Shift+Enter for new line
        </p>
      </form>
    </div>
  );
}

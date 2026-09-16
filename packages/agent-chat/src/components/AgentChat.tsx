import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import type { AgentChatProps, ChatMessage, InteractiveComponent, BrowserAction } from '../types';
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
  onVisibilityRequest,
  onRestart,
  onClose,
}: AgentChatProps) {
  const handleBrowserActions = useCallback(async (actions: BrowserAction[], message: ChatMessage, sendResult: (results: any) => void) => {
    if (onBrowserActionsReceived) {
      return onBrowserActionsReceived(actions, message, sendResult);
    }
    
    const isExtensionInstalled = typeof (window as any).__MCP_EXTENSION_INSTALLED__ !== 'undefined';
    if (!isExtensionInstalled) {
      const errorResults = actions.map(a => ({
        action: a.action,
        status: "error",
        message: "MCP Chrome Extension is not installed. Browser actions are disabled."
      }));
      sendResult(errorResults);
      return;
    }

    console.log("[AgentChat] Executing browser actions:", actions);
    const isOnlyObservation = actions.every(a => a.action === "explore_dom" || a.action === "take_screenshot");
    
    if (!isOnlyObservation && onVisibilityRequest) {
      onVisibilityRequest(false);
    }
    
    const results: any[] = [];

    for (const action of actions) {
      try {
        if (action.action === "explore_dom") {
          const rootElement = action.selector ? document.querySelector(action.selector) : document;
          if (!rootElement) {
            results.push({ action: "explore_dom", status: "error", message: `Selector ${action.selector} not found.` });
            continue;
          }
          
          const interactiveEls = Array.from(rootElement.querySelectorAll('button, a, input, h1, h2, h3'))
            .map((el: any, index) => {
              const aiId = `ai-${index}`;
              el.setAttribute('data-ai-id', aiId);

              const value = (el as HTMLInputElement).value;
              const text = el.textContent?.trim() || value || el.getAttribute('placeholder') || el.getAttribute('aria-label') || el.getAttribute('name') || '';
              
              return {
                tag: el.tagName.toLowerCase(),
                text: text.substring(0, 100),
                selector: `[data-ai-id="${aiId}"]`
              };
            })
            .filter(el => el.text)
            .slice(0, 50);
      
          results.push({ action: "explore_dom", result: interactiveEls });
          continue;
        }
        else if (action.action === "take_screenshot") {
          results.push({ action: "take_screenshot", result: "Screenshot captured natively." });
          continue;
        }
        else if (action.action === "navigate" && action.url) {
          window.open(action.url, "_blank");
          results.push({ action: "navigate", status: "success" });
        } 
        else if (action.action === "scroll") {
          const direction = action.direction === "up" ? -1 : 1;
          const amount = action.amount || window.innerHeight / 2;
          window.scrollBy({ top: direction * amount, behavior: "smooth" });
          results.push({ action: "scroll", status: "success" });
        } 
        else if (action.action === "wait") {
          const delay = action.timeout_ms || 1000;
          await new Promise(resolve => setTimeout(resolve, delay));
          results.push({ action: "wait", status: "success" });
        }
        else if (action.selector) {
          const el = document.querySelector(action.selector) as HTMLElement | HTMLInputElement;
          if (!el) {
             results.push({ action: action.action, status: "error", message: `Element not found: ${action.selector}` });
            continue;
          }

          el.scrollIntoView({ behavior: "smooth", block: "center" });
          await new Promise(r => setTimeout(r, 400));

          let cursor = document.getElementById('ai-fake-cursor');
          if (!cursor) {
            cursor = document.createElement('div');
            cursor.id = 'ai-fake-cursor';
            cursor.style.position = 'fixed';
            cursor.style.zIndex = '999999';
            cursor.style.pointerEvents = 'none';
            cursor.style.transition = 'transform 0.6s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s ease-in-out';
            
            const startX = window.innerWidth - 60;
            const startY = window.innerHeight - 60;
            cursor.style.transform = `translate(${startX}px, ${startY}px)`;
            cursor.style.opacity = '0';
            cursor.style.top = '0px';
            cursor.style.left = '0px';
            
            cursor.innerHTML = `
              <div style="position: relative; width: 32px; height: 32px;">
                <div style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; background: #3b82f6; opacity: 0.3; border-radius: 50%; filter: blur(8px); animation: ai-cursor-pulse 2s infinite;"></div>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="#3b82f6" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style="position: relative; z-index: 2; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.2));">
                  <path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" />
                </svg>
              </div>
            `;
            if (!document.getElementById('ai-cursor-style')) {
               const style = document.createElement('style');
               style.id = 'ai-cursor-style';
               style.innerHTML = `@keyframes ai-cursor-pulse { 0% { transform: scale(1); opacity: 0.3; } 50% { transform: scale(1.5); opacity: 0.6; } 100% { transform: scale(1); opacity: 0.3; } }`;
               document.head.appendChild(style);
            }
            
            document.body.appendChild(cursor);
            cursor.getBoundingClientRect();
          }

          cursor.style.opacity = '1';
          const rect = el.getBoundingClientRect();
          const targetX = rect.left + (rect.width / 2) - 4; 
          const targetY = rect.top + (rect.height / 2) - 4;

          cursor.style.transform = `translate(${targetX}px, ${targetY}px)`;
          
          const originalOutline = el.style.outline;
          const originalTransition = el.style.transition;
          const originalBoxShadow = el.style.boxShadow;
          
          el.style.transition = "outline 0.2s ease-in-out, box-shadow 0.2s ease-in-out";
          el.style.outline = "4px solid #3b82f6";
          el.style.boxShadow = "0 0 15px rgba(59, 130, 246, 0.5)";
          
          await new Promise(r => setTimeout(r, 600));

          if (action.action === "click" || action.action === "check" || action.action === "uncheck") {
            cursor.style.transform = `translate(${targetX}px, ${targetY}px) scale(0.8)`;
            await new Promise(r => setTimeout(r, 150));
            cursor.style.transform = `translate(${targetX}px, ${targetY}px) scale(1)`;
            await new Promise(r => setTimeout(r, 150));
          }
          
          el.style.outline = originalOutline;
          el.style.transition = originalTransition;
          el.style.boxShadow = originalBoxShadow;

          if (action.action === "click") {
            const currentEl = (document.querySelector(action.selector) as any) || el;
            const reactPropsKey = Object.keys(currentEl).find(key => key.startsWith('__reactProps$'));
            if (reactPropsKey && currentEl[reactPropsKey] && typeof currentEl[reactPropsKey].onClick === 'function') {
              currentEl[reactPropsKey].onClick({
                bubbles: true, cancelable: true, button: 0, defaultPrevented: false,
                isDefaultPrevented: () => false, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false,
                preventDefault: () => {}, stopPropagation: () => {}, target: currentEl, currentTarget: currentEl
              });
            } else {
              currentEl.dispatchEvent(new MouseEvent('click', { view: window, bubbles: true, cancelable: true, buttons: 1 }));
              currentEl.click();
            }
            results.push({ action: "click", status: "success" });
          } 
          else if (action.action === "fill" && action.text !== undefined) {
            if ('value' in el) {
              const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
              nativeInputValueSetter?.call(el, action.text);
              el.dispatchEvent(new Event('input', { bubbles: true }));
              el.dispatchEvent(new Event('change', { bubbles: true }));
              results.push({ action: "fill", status: "success" });
            }
          } 
          else if (action.action === "select" && action.value !== undefined) {
            if ('value' in el) {
              (el as unknown as HTMLSelectElement).value = action.value;
              el.dispatchEvent(new Event('change', { bubbles: true }));
              results.push({ action: "select", status: "success" });
            }
          } 
          else if (action.action === "check") {
            if ('checked' in el && el.type === "checkbox") {
              (el as HTMLInputElement).checked = true;
              el.dispatchEvent(new Event('change', { bubbles: true }));
              results.push({ action: "check", status: "success" });
            }
          } 
          else if (action.action === "uncheck") {
            if ('checked' in el && el.type === "checkbox") {
              (el as HTMLInputElement).checked = false;
              el.dispatchEvent(new Event('change', { bubbles: true }));
              results.push({ action: "uncheck", status: "success" });
            }
          } 
          else if (action.action === "press_key" && action.key) {
            el.dispatchEvent(new KeyboardEvent('keydown', { key: action.key, bubbles: true }));
            el.dispatchEvent(new KeyboardEvent('keyup', { key: action.key, bubbles: true }));
            results.push({ action: "press_key", status: "success" });
          }
        }
      } catch (err: any) {
        console.error(`Failed to execute action ${action.action}:`, err);
        results.push({ action: action.action, status: "error", message: err.message });
      }
    }

    if (isOnlyObservation) {
      sendResult(results);
    } else {
      setTimeout(() => {
        const cursor = document.getElementById('ai-fake-cursor');
        if (cursor) cursor.style.opacity = '0';
        
        if (onVisibilityRequest) onVisibilityRequest(true);
        sendResult(results);
      }, 2000);
    }
  }, [onBrowserActionsReceived, onVisibilityRequest]);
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
    onBrowserActionsReceived: handleBrowserActions,
  });

  const [input, setInput] = useState('');
  const [hasMcpExtension, setHasMcpExtension] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // ── MCP Extension Check ────────────────────────────────────────
  useEffect(() => {
    if (enableDomObserver) {
      // Check if MCP extension is installed via global flag
      if (typeof (window as any).__MCP_EXTENSION_INSTALLED__ === 'undefined') {
        setHasMcpExtension(false);
      } else {
        setHasMcpExtension(true);
      }
    }
  }, [enableDomObserver]);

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
        <div className="ac-flex ac-items-center ac-gap-2">
          {onRestart && (
            <button 
              onClick={onRestart}
              className="ac-p-1.5 ac-text-white/50 hover:ac-text-white hover:ac-bg-white/10 ac-rounded-md ac-transition-colors"
              title="Restart Conversation"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
                <path d="M3 3v5h5"></path>
              </svg>
            </button>
          )}
          {onClose && (
            <button 
              onClick={onClose}
              className="ac-p-1.5 ac-text-white/50 hover:ac-text-white hover:ac-bg-white/10 ac-rounded-md ac-transition-colors"
              title="Close Chat"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          )}
          <ConnectionBadge connected={isConnected} />
        </div>
      </header>

      {enableDomObserver && !hasMcpExtension && (
        <div className="ac-bg-blue-900/40 ac-border-b ac-border-blue-500/20 ac-px-4 ac-py-2 ac-flex ac-items-center ac-gap-2">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <span className="ac-text-xs ac-text-blue-200">
            Install the MCP Chrome Extension for full browser automation. Just chatting is currently enabled.
          </span>
        </div>
      )}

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

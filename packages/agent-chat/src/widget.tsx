import { useState, useEffect, useCallback } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { AgentProvider } from './context/AgentProvider';
import { AgentChat } from './components/AgentChat';
import { logger } from './utils/logger';
import './styles.css';

export interface AgentChatWidgetOptions {
  wsUrl?: string;
  historyApiUrl?: string;
  voiceApiUrl?: string;
  botId?: string;
  conversationId?: string;
  authToken?: string;
  userPlaceholder?: string;
  enableBrowserAutomation?: boolean;
  enableDomObserver?: boolean;
  mode?: 'floating' | 'embedded';
  position?: 'bottom-right' | 'bottom-left';
  primaryColor?: string;
  title?: string;
  initialOpen?: boolean;
  debug?: boolean;
}

export interface AgentChatController {
  open: () => void;
  close: () => void;
  toggle: () => void;
  restart: () => void;
  destroy: () => void;
}

function getStoredOrNewSessionId(explicitId?: string): string {
  if (explicitId && explicitId.trim().length > 0) {
    return explicitId;
  }
  const storageKey = 'ai_agent_conversation_id';
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved && saved !== 'default-session') {
      return saved;
    }
  } catch (err: unknown) {
    console.warn('[AgentChatWidget] Could not access localStorage:', err);
  }

  const random =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const newId = `session-${random}`;

  try {
    localStorage.setItem(storageKey, newId);
  } catch {
    // localStorage may be disabled in private mode
  }
  return newId;
}

interface WidgetInternalProps extends AgentChatWidgetOptions {
  onControllerReady?: (controller: AgentChatController) => void;
}

/** Must stay in sync with the `max-width` breakpoint in styles.css. */
const MOBILE_MEDIA_QUERY = '(max-width: 640px)';

function WidgetContainer({
  wsUrl = 'ws://localhost:8080',
  historyApiUrl = 'http://localhost:8080/api/conversations',
  voiceApiUrl,
  botId = 'default',
  conversationId: propConversationId,
  authToken,
  userPlaceholder = 'Type a message…',
  enableBrowserAutomation = true,
  enableDomObserver = true,
  mode = 'floating',
  position = 'bottom-right',
  primaryColor = '#2563eb',
  initialOpen = false,
  debug,
  onControllerReady,
}: WidgetInternalProps) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const [conversationId, setConversationId] = useState<string>(() =>
    getStoredOrNewSessionId(propConversationId),
  );

  const restartConversation = useCallback(() => {
    const random =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const newId = `session-${random}`;
    try {
      localStorage.setItem('ai_agent_conversation_id', newId);
    } catch {
      // Ignore
    }
    setConversationId(newId);
  }, []);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  useEffect(() => {
    if (onControllerReady) {
      onControllerReady({
        open,
        close,
        toggle,
        restart: restartConversation,
        destroy: () => {},
      });
    }
  }, [onControllerReady, open, close, toggle, restartConversation]);

  // On phones the floating panel is a full-screen sheet — lock the host page
  // scroll behind it so touch-scrolling the chat doesn't move the page.
  useEffect(() => {
    if (mode !== 'floating' || !isOpen || typeof window === 'undefined') return;
    if (!window.matchMedia(MOBILE_MEDIA_QUERY).matches) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mode, isOpen]);

  if (mode === 'embedded') {
    return (
      <AgentProvider>
        <div className="ac-widget-embedded">
          <AgentChat
            conversationId={conversationId}
            botId={botId}
            wsUrl={wsUrl}
            historyApiUrl={historyApiUrl}
            voiceApiUrl={voiceApiUrl}
            authToken={authToken}
            userPlaceholder={userPlaceholder}
            enableBrowserAutomation={enableBrowserAutomation}
            enableDomObserver={enableDomObserver}
            isVisible={true}
            onRestart={restartConversation}
            debug={debug}
            className="ac-flex-1"
          />
        </div>
      </AgentProvider>
    );
  }

  const isLeft = position === 'bottom-left';
  const launcherClassName = [
    'ac-widget-launcher',
    isLeft && 'ac-widget-launcher--left',
    isOpen && 'ac-widget-launcher--open',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <AgentProvider>
      <div className={launcherClassName}>
        {/* Floating Chat Panel (full-screen sheet on mobile) */}
        <div
          className="ac-widget-panel"
          hidden={!isOpen}
          role="dialog"
          aria-label="AI chat assistant"
        >
          <AgentChat
            conversationId={conversationId}
            botId={botId}
            wsUrl={wsUrl}
            historyApiUrl={historyApiUrl}
            voiceApiUrl={voiceApiUrl}
            authToken={authToken}
            userPlaceholder={userPlaceholder}
            enableBrowserAutomation={enableBrowserAutomation}
            enableDomObserver={enableDomObserver}
            isVisible={isOpen}
            onVisibilityRequest={(vis) => setIsOpen(vis)}
            onRestart={restartConversation}
            onClose={() => setIsOpen(false)}
            debug={debug}
            className="ac-flex-1"
          />
        </div>

        {/* Floating Trigger Button */}
        <button
          type="button"
          onClick={toggle}
          aria-label={isOpen ? 'Close chat' : 'Open AI chat assistant'}
          aria-expanded={isOpen}
          className="ac-widget-fab"
          style={{ backgroundColor: primaryColor }}
        >
          {isOpen ? (
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          ) : (
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            </svg>
          )}
        </button>
      </div>
    </AgentProvider>
  );
}

// ── Standalone Initialization API ──────────────────────────────────────

const activeRoots = new Map<Element, Root>();

export function init(
  options: AgentChatWidgetOptions = {},
  targetElement?: Element | null,
): AgentChatController {
  if (options.debug !== undefined) {
    logger.setDebug(options.debug);
  }

  let container = targetElement;
  if (!container) {
    let defaultMount = document.getElementById('agent-chat-root');
    if (!defaultMount) {
      defaultMount = document.createElement('div');
      defaultMount.id = 'agent-chat-root';
      document.body.appendChild(defaultMount);
    }
    container = defaultMount;
  }

  // Destroy previous root on this element if any
  const existingRoot = activeRoots.get(container);
  if (existingRoot) {
    existingRoot.unmount();
    activeRoots.delete(container);
  }

  const root = createRoot(container);
  activeRoots.set(container, root);

  const controllerRef: AgentChatController = {
    open: () => {},
    close: () => {},
    toggle: () => {},
    restart: () => {},
    destroy: () => {
      root.unmount();
      if (container) activeRoots.delete(container);
    },
  };

  root.render(
    <WidgetContainer
      {...options}
      onControllerReady={(ctl) => {
        controllerRef.open = ctl.open;
        controllerRef.close = ctl.close;
        controllerRef.toggle = ctl.toggle;
        controllerRef.restart = ctl.restart;
      }}
    />,
  );

  return controllerRef;
}

// ── Auto-Mount on Declarative Elements ─────────────────────────────────

function parseAttributes(el: HTMLElement): AgentChatWidgetOptions {
  return {
    wsUrl: el.dataset.wsUrl || el.getAttribute('ws-url') || undefined,
    historyApiUrl: el.dataset.historyApiUrl || el.getAttribute('history-api-url') || undefined,
    voiceApiUrl: el.dataset.voiceApiUrl || el.getAttribute('voice-api-url') || undefined,
    botId: el.dataset.botId || el.getAttribute('bot-id') || undefined,
    conversationId: el.dataset.conversationId || el.getAttribute('conversation-id') || undefined,
    authToken: el.dataset.authToken || el.getAttribute('auth-token') || undefined,
    userPlaceholder: el.dataset.userPlaceholder || el.getAttribute('user-placeholder') || undefined,
    enableBrowserAutomation:
      (el.dataset.browserAutomation ?? el.getAttribute('enable-browser-automation')) !== 'false',
    enableDomObserver:
      (el.dataset.domObserver ?? el.getAttribute('enable-dom-observer')) !== 'false',
    mode: ((el.dataset.mode || el.getAttribute('mode')) as 'floating' | 'embedded') || 'floating',
    position:
      ((el.dataset.position || el.getAttribute('position')) as 'bottom-right' | 'bottom-left') ||
      'bottom-right',
    primaryColor: el.dataset.primaryColor || el.getAttribute('primary-color') || undefined,
    title: el.dataset.title || el.getAttribute('title') || undefined,
    initialOpen: (el.dataset.initialOpen ?? el.getAttribute('initial-open')) === 'true',
    debug: (el.dataset.debug ?? el.getAttribute('debug')) === 'true' || undefined,
  };
}

function autoMount() {
  if (typeof document === 'undefined') return;

  const elements = document.querySelectorAll<HTMLElement>('#agent-chat-root, [data-agent-chat]');
  elements.forEach((el) => {
    if (el.dataset.agentChatMounted === 'true') return;
    el.dataset.agentChatMounted = 'true';
    const opts = parseAttributes(el);
    init(opts, el);
  });
}

// ── Web Component Custom Element ───────────────────────────────────────

class AgentChatCustomElement extends HTMLElement {
  private controller: AgentChatController | null = null;

  connectedCallback() {
    const opts = parseAttributes(this);
    this.controller = init(opts, this);
  }

  disconnectedCallback() {
    if (this.controller) {
      this.controller.destroy();
      this.controller = null;
    }
  }

  open() {
    this.controller?.open();
  }

  close() {
    this.controller?.close();
  }

  toggle() {
    this.controller?.toggle();
  }

  restart() {
    this.controller?.restart();
  }
}

// Register custom element if supported
if (typeof window !== 'undefined' && 'customElements' in window) {
  if (!customElements.get('agent-chat-widget')) {
    customElements.define('agent-chat-widget', AgentChatCustomElement);
  }
}

// Execute auto-mount when DOM is ready
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', autoMount);
  } else {
    autoMount();
  }
}

// Export global on window
if (typeof window !== 'undefined') {
  const globalObj = window as unknown as {
    AgentChatWidget?: {
      init: typeof init;
      getLogs: () => import('./utils/logger').LogEntry[];
      exportLogs: () => string;
      copyLogs: () => Promise<boolean>;
      enableDebug: (enabled?: boolean) => void;
      clearLogs: () => void;
    };
  };
  globalObj.AgentChatWidget = {
    init,
    getLogs: () => logger.getLogs(),
    exportLogs: () => logger.exportLogs(),
    copyLogs: () => logger.copyLogs(),
    enableDebug: (enabled: boolean = true) => logger.setDebug(enabled),
    clearLogs: () => logger.clear(),
  };
}

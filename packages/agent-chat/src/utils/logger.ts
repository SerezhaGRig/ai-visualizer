export interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  category: 'WS' | 'DOM' | 'MCP' | 'Session' | 'UI' | 'Voice';
  message: string;
  data?: unknown;
}

function sanitizeData(data: unknown): unknown {
  if (data === undefined || data === null) return data;
  if (typeof data === 'function') return '[Function]';
  if (typeof data === 'object' && typeof (data as { nodeType?: unknown }).nodeType === 'number') {
    const el = data as Element;
    return {
      tagName: el.tagName ? el.tagName.toLowerCase() : 'element',
      id: el.id || undefined,
      className: typeof el.className === 'string' ? el.className : undefined,
      text: el.textContent?.slice(0, 50),
    };
  }
  if (data instanceof Error) {
    return { name: data.name, message: data.message, stack: data.stack };
  }
  try {
    return JSON.parse(JSON.stringify(data));
  } catch {
    return String(data);
  }
}

class DiagnosticLogger {
  private logs: LogEntry[] = [];
  private maxLogs = 250;
  private debugEnabled = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem('agent_chat_debug');
        const urlParams = new URLSearchParams(window.location.search);
        this.debugEnabled = stored === 'true' || urlParams.has('agent_debug');
      } catch {
        // LocalStorage might be blocked
      }
    }
  }

  setDebug(enabled: boolean) {
    this.debugEnabled = enabled;
    try {
      if (enabled) {
        localStorage.setItem('agent_chat_debug', 'true');
        console.log(
          '%c[AgentChat:Logger]%c 🟢 Diagnostic logging enabled.',
          'color: #3b82f6; font-weight: bold',
          'color: inherit',
        );
      } else {
        localStorage.removeItem('agent_chat_debug');
        console.log(
          '%c[AgentChat:Logger]%c ⚪ Diagnostic logging disabled.',
          'color: #94a3b8; font-weight: bold',
          'color: inherit',
        );
      }
    } catch {
      // Ignore
    }
  }

  isDebug(): boolean {
    return this.debugEnabled;
  }

  info(category: LogEntry['category'], message: string, data?: unknown) {
    this.record('info', category, message, data);
    console.log(
      `%c[AgentChat:${category}]%c ${message}`,
      'color: #38bdf8; font-weight: bold',
      'color: inherit',
      data !== undefined ? data : '',
    );
  }

  debug(category: LogEntry['category'], message: string, data?: unknown) {
    this.record('debug', category, message, data);
    if (this.debugEnabled) {
      console.debug(
        `%c[AgentChat:${category}]%c 🔍 ${message}`,
        'color: #a855f7; font-weight: bold',
        'color: inherit',
        data !== undefined ? data : '',
      );
    }
  }

  warn(category: LogEntry['category'], message: string, data?: unknown) {
    this.record('warn', category, message, data);
    console.warn(
      `%c[AgentChat:${category}]%c ⚠️ ${message}`,
      'color: #f59e0b; font-weight: bold',
      'color: inherit',
      data !== undefined ? data : '',
    );
  }

  error(category: LogEntry['category'], message: string, data?: unknown) {
    this.record('error', category, message, data);
    console.error(
      `%c[AgentChat:${category}]%c ❌ ${message}`,
      'color: #ef4444; font-weight: bold',
      'color: inherit',
      data !== undefined ? data : '',
    );
  }

  private record(
    level: LogEntry['level'],
    category: LogEntry['category'],
    message: string,
    data?: unknown,
  ) {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      category,
      message,
      data: sanitizeData(data),
    };
    this.logs.push(entry);
    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }
  }

  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  clear() {
    this.logs = [];
  }

  exportLogs(): string {
    const dump = {
      exportedAt: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      url: typeof window !== 'undefined' ? window.location.href : 'unknown',
      logCount: this.logs.length,
      logs: this.logs,
    };
    return JSON.stringify(dump, null, 2);
  }

  async copyLogs(): Promise<boolean> {
    const text = this.exportLogs();
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        console.log(
          '%c[AgentChat:Logger]%c 📋 Debug logs copied to clipboard!',
          'color: #10b981; font-weight: bold',
          'color: inherit',
        );
        return true;
      } catch (err: unknown) {
        console.warn('[AgentChat:Logger] Failed to copy logs to clipboard:', err);
      }
    }
    return false;
  }
}

export const logger = new DiagnosticLogger();

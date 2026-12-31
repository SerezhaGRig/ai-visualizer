# @sg-org/agent-chat

A fully typed, reusable React Chat component for AI agent communication. This package provides a complete UI widget for chatting with an AI backend, including real-time WebSockets, interactive components (cards, buttons, toasts), voice dictation, and in-page browser DOM automation.

## Installation

Ensure this package is linked or installed in your workspace.

```bash
npm install @sg-org/agent-chat
```

## Setup & Usage

To use the agent chat properly, you should wrap your application (or the relevant part of it) in the `<AgentProvider>`. This provider manages the global state for AI capabilities (such as whether Browser Automation is currently active).

### 1. Wrap your App

```tsx
import { AgentProvider } from '@sg-org/agent-chat';

function App() {
  return (
    <AgentProvider>
      <YourRouterOrComponents />
    </AgentProvider>
  );
}
```

### 2. Render the Chat Component

Render the `<AgentChat>` widget wherever you need it in your UI. The component is highly customizable via props.

```tsx
import { AgentChat } from '@sg-org/agent-chat';
import '@sg-org/agent-chat/styles.css'; // Don't forget to import the styles!

function ChatWidget() {
  return (
    <AgentChat 
      conversationId="unique-session-id"
      wsUrl="ws://localhost:8080"
      historyApiUrl="http://localhost:8080/api/conversations"
      enableBrowserAutomation={true}
      enableDomObserver={true}
    />
  );
}
```

### 3. Dynamic Capabilities

You can dynamically toggle AI capabilities at runtime using the `useAgentConfig` hook:

```tsx
import { useEffect } from 'react';
import { useAgentConfig } from '@sg-org/agent-chat';

function InteractivePage() {
  const { setCapability } = useAgentConfig();

  useEffect(() => {
    setCapability('browser', true);
    return () => setCapability('browser', false);
  }, [setCapability]);

  return <div>Interactive View</div>;
}
```

### 4. Backend Bot Configuration (`botId`)

To connect the chat interface to a specific AI configuration on your backend (which includes its system prompts, available tools, and external data sources), pass a `botId` prop.

```tsx
<AgentChat 
  conversationId="unique-session-id"
  wsUrl="ws://localhost:8080"
  historyApiUrl="http://localhost:8080/api/conversations"
  botId="my-custom-sales-bot"
/>
```

> **Note on Security:** In previous versions, API tokens and `dataSources` could be passed directly from the frontend. This was removed to prevent Server-Side Request Forgery (SSRF) and token leaks. All sensitive API configurations must now be managed securely on your backend and linked to a `botId`.
>
> Please refer to the **[Backend README](../../backend/README.md)** and the backend `openapi.yaml` specification for details on how to define, configure, and secure your bot configurations and `specUrl` payloads.

## Available Settings (Props)

The `<AgentChat>` component accepts the following configuration options:

| Prop | Type | Description |
|------|------|-------------|
| `conversationId` | `string` | **Required.** The unique identifier for the current chat session. |
| `wsUrl` | `string` | **Required.** The WebSocket endpoint of your AI backend (e.g., `ws://localhost:8080`). |
| `historyApiUrl` | `string` | **Required.** The REST API endpoint to fetch previous chat history. |
| `voiceApiUrl` | `string` | Optional REST endpoint for handling voice dictation transcription. |
| `authToken` | `string` | Optional Bearer token to append to WS connections and REST requests. |
| `userPlaceholder` | `string` | Custom placeholder text for the chat input field. |
| `className` | `string` | Additional Tailwind classes for the root container. |
| `enableBrowserAutomation`| `boolean`| If `true`, the AI is allowed to interact with the DOM, click buttons, and read the webpage. |
| `enableDomObserver` | `boolean`| If `true`, automatically observes the DOM for changes and syncs them with the AI backend. |
| `actions` | `ActionDefinition[]` | An array of hardcoded frontend actions the AI can trigger directly (e.g., specific UI state changes). |
| `isVisible` | `boolean` | Indicates if the widget is open. Useful if the chat lives in a togglable floating window. |
| `onVisibilityRequest` | `(v: boolean) => void` | Fired when the chat requests to open or close (e.g. before taking a screenshot). |
| `onRestart` | `() => void` | Fired when the user clicks the restart icon in the chat header. |
| `onClose` | `() => void` | Fired when the user clicks the close icon in the chat header. |
| `onToolCallsReceived` | `Function` | Override the default MCP DOM tool call execution runner. |
| `renderCustomComponent` | `Function` | Provide custom React components to render specific Interactive JSON cards returned by the AI. |
| `botId` | `string` | Identifier for the backend bot configuration to apply. |

---

## 🌐 Standalone Embeddable Widget (PHP / Symfony / Non-React Projects)

If your project does not use React (e.g. PHP Symfony, Laravel, WordPress, Django, or static HTML), you can use the pre-built standalone bundle. It bundles React, styles, and drivers into a single self-contained script with zero host dependencies.

### 1. Build the standalone bundle
```bash
npm run build:widget
```
This produces:
- `dist/agent-chat-widget.js` (Self-contained IIFE bundle with styles and runtime inlined)
- `dist/agent-chat-widget.css` (Optional standalone stylesheet)

### 2. Embed via Declarative HTML / Twig (Symfony Example)
```html
<!-- Load the widget bundle (styles & runtime inlined) -->
<script defer src="{{ asset('assets/agent-chat/agent-chat-widget.js') }}"></script>

<!-- Add the trigger container (floating button + panel) with Browser Automation enabled -->
<div id="agent-chat-root"
     data-ws-url="wss://api.your-domain.com"
     data-history-api-url="https://api.your-domain.com/api/conversations"
     data-voice-api-url="https://api.your-domain.com/api/transcribe"
     data-bot-id="default"
     data-conversation-id="session-{{ app.session.id }}"
     data-browser-automation="true"
     data-dom-observer="true"
     data-mode="floating"
     data-position="bottom-right"
     data-primary-color="#2563eb">
</div>
```

Or use the Custom Element directly:
```html
<agent-chat-widget 
  ws-url="wss://api.your-domain.com"
  history-api-url="https://api.your-domain.com/api/conversations"
  voice-api-url="https://api.your-domain.com/api/transcribe"
  bot-id="default"
  conversation-id="session-{{ app.session.id }}"
  enable-browser-automation="true"
  enable-dom-observer="true"
  mode="floating"
  position="bottom-right"
></agent-chat-widget>
```

### 3. Programmatic JavaScript API
```javascript
const chat = window.AgentChatWidget.init({
  wsUrl: 'wss://api.your-domain.com',
  historyApiUrl: 'https://api.your-domain.com/api/conversations',
  voiceApiUrl: 'https://api.your-domain.com/api/transcribe',
  botId: 'default',
  conversationId: 'session-{{ app.session.id }}', // Or custom UUID
  enableBrowserAutomation: true,
  enableDomObserver: true,
  mode: 'floating',
  position: 'bottom-right',
  primaryColor: '#2563eb'
});

// Control programmatically:
chat.open();
chat.close();
chat.toggle();
chat.restart();
```

> 💡 **Note on `conversation-id`:**
> - **If specified** (e.g. `data-conversation-id="session-{{ app.session.id }}"`): The chat session is strictly tied to the Symfony PHP session or authenticated user ID.
> - **If omitted**: The widget automatically generates a unique UUID and stores it in the browser's `localStorage` (`ai_agent_conversation_id`), preserving the conversation across page reloads and navigations automatically.


---

## 🤖 How Browser Automation Works in Non-React / Symfony Apps

The standalone widget includes the full `@sg-org/dom-driver` engine compiled into `agent-chat-widget.js`. It executes browser automations **natively against the host webpage** without requiring Chrome extensions or React dependencies:

1. **DOM Discovery (`observe_page` / `exploreDom`)**:
   - The driver inspects the live host DOM for all interactive elements (`button`, `a`, `input`, `select`, `textarea`, forms, and headings).
   - Each element is automatically assigned a temporary locator attribute (`data-ai-id="ai-N"`).
   - The snapshot is delivered to the AI agent so it understands the active page layout.

2. **Smooth Scrolling & Viewport Centering**:
   - When the AI initiates an action on an element, it automatically calls `el.scrollIntoView({ behavior: 'smooth', block: 'center' })` to bring the target element into the user's viewport.

3. **Visual Cursor & Element Highlighting**:
   - Spawns a visual cursor overlay (`#ai-fake-cursor`) that glides across the screen towards the target element (`animateCursorTo`).
   - Outlines the target element with a glowing blue boundary (`highlightElement`) and plays a visual click ripple (`clickAnimation`).

4. **Multi-layer Native Event Dispatching (`triggerClick`, `fill`, etc.)**:
   - To guarantee compatibility with frontend frameworks used in PHP/Symfony (Stimulus, Turbo, Alpine.js, React, Vue, jQuery, or vanilla HTML forms), actions dispatch the full native browser event pipeline:
     - **Clicks**: Fires `PointerEvent` (`pointerdown`, `pointerup`), `MouseEvent` (`mousedown`, `mouseup`, `click`), and `.click()`.
     - **Form Typing**: Updates the DOM property descriptor and dispatches both `input` and `change` bubbling events.
     - **Select / Checkbox**: Toggles `checked` / `selected` and fires `change` events.

5. **Auto-Hiding During Actions**:
   - The chat window temporarily minimizes (`onVisibilityRequest(false)`) while browser actions are running so the user has an unobstructed view of the page.
   - Once all actions finish, the chat window re-opens (`onVisibilityRequest(true)`), captures the updated DOM state, and returns the result to the AI agent.

---

## 🔍 Remote Debugging & Diagnostic Logging (For Remote Developers)

To help frontend developers and remote teams debug WebSocket connection issues, MCP tool execution, or DOM actions in Symfony / remote environments without guessing, `agent-chat` comes with an integrated **Diagnostic Logger**.

### 1. Enabling Debug Logging

There are 4 quick ways to enable verbose debug logs:

- **Via HTML / Twig attribute**:
  ```html
  <div id="agent-chat-root"
       data-debug="true"
       ...>
  </div>
  ```
- **Via URL query parameter** (great for quick testing without code changes):
  ```text
  https://your-symfony-app.com/page?agent_debug=1
  ```
- **Via Browser DevTools Console**:
  ```javascript
  AgentChatWidget.enableDebug(true);
  ```
- **Via LocalStorage** (persists across reloads):
  ```javascript
  localStorage.setItem('agent_chat_debug', 'true');
  ```

### 2. Live Console Badges

When enabled, the browser console prints formatted, color-coded diagnostic logs for every lifecycle event:
- `[AgentChat:WS]` 🚀 Outgoing WebSocket messages (`conversation.join`, `chat.send`, `tools.response`)
- `[AgentChat:WS]` 📥 Incoming server events (`message.created`, `message.updated`, `tools.execute`, `agent.status`)
- `[AgentChat:MCP]` 🛠️ Tool calls received from AI and responses dispatched back
- `[AgentChat:DOM]` 🎯 Elements discovered, scrolled into view, highlighted, and clicked
- `[AgentChat:Session]` 💬 Chat messages, optimistic updates, and REST history fetches
- `[AgentChat:UI]` 👆 Interactive confirmation cards and button group submissions

### 3. How Remote Developers Can Export Logs for You

When a remote developer experiences an issue, they can simply press **F12** in their browser, go to the **Console** tab, and run:

```javascript
await AgentChatWidget.copyLogs();
```

This copies the entire structured JSON log buffer (up to 250 recent events with full timestamps, payloads, errors, URL, and user-agent) **directly into their clipboard**. They can paste this JSON into Slack, an issue tracker, or email, allowing you to instantly inspect:
1. Did the WebSocket successfully connect and join the conversation?
2. Did the AI send a `tools.execute` event or get stuck?
3. What elements were returned in the DOM observation?
4. Did the client send back `tools.response` or did an error occur?

Other available console helpers:
```javascript
AgentChatWidget.getLogs();     // Returns array of log objects
AgentChatWidget.exportLogs();  // Returns JSON formatted string
AgentChatWidget.clearLogs();   // Clears in-memory log buffer
```



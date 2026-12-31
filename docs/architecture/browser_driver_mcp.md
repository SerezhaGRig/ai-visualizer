# Browser DOM Driver Architecture: In-Page Visual Automation via MCP

This document specifies how the AI Visualizer performs **native browser automation** without headless browsers or external extensions. The AI stages MCP-style commands that are executed directly inside the user's live browser tab with animated cursor feedback and real DOM event dispatch.

---

## 1. Architecture Overview

The DOM Driver stack executes entirely **client-side**, inside the same React application the user is interacting with. No external processes, no Puppeteer, no DevTools Protocol — just pure DOM APIs.

```mermaid
graph TD
    classDef backend fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    classDef frontend fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef dom fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    classDef page fill:#fff3e0,stroke:#e65100,stroke-width:2px

    subgraph Backend ["Backend — LangGraph AI"]
        Supervisor["Supervisor Agent"]
        BrowserAgent["Browser Subagent"]
        ObserveTool["observe_page tool"]
        InteractTool["interact_with_page tool"]

        Supervisor -->|"delegate_to_browser"| BrowserAgent
        BrowserAgent --> ObserveTool
        BrowserAgent --> InteractTool
    end

    subgraph Frontend ["Frontend — React Client"]
        ChatUI["AgentChat Component"]
        Adapter["McpDomAdapter"]
        Driver["DomDriver"]
        Runner["ActionRunner"]
        Visuals["VisualEffects"]
        Observer["DomObserver (explore_dom)"]
        Registry["ActionRegistry (Singleton)"]

        ChatUI -->|"MCP tools/call via WS"| Adapter
        Adapter -->|"Translate JSON-RPC → BrowserAction"| Driver
        Driver --> Runner
        Runner --> Visuals
        Runner --> Observer
        Runner --> Registry
    end

    subgraph LivePage ["User's Live DOM"]
        Elements["Interactive Elements"]
        Cursor["AI Cursor (Animated SVG)"]
        Highlights["Element Highlights"]
    end

    ObserveTool -.->|"MCP JSON-RPC over WS"| ChatUI
    InteractTool -.->|"MCP JSON-RPC over WS"| ChatUI
    Visuals -->|"Animate"| Cursor
    Visuals -->|"Outline + Glow"| Highlights
    Runner -->|"Dispatch Native Events"| Elements

    class Backend,Supervisor,BrowserAgent,ObserveTool,InteractTool backend
    class Frontend,ChatUI,Adapter,Driver,Runner frontend
    class Visuals,Observer,Registry dom
    class LivePage,Elements,Cursor,Highlights page
```

---

## 2. Communication Flow

### 2.1 Full Lifecycle: Observe → Interact → Verify

```mermaid
sequenceDiagram
    participant User
    participant AI as Backend AI (LangGraph)
    participant WS as WebSocket Layer
    participant Chat as AgentChat (React)
    participant Adapter as McpDomAdapter
    participant Driver as DomDriver
    participant Page as User's Live Page

    User->>AI: "Click the Submit button"
    AI->>AI: Supervisor → delegate_to_browser

    Note over AI: Step 1 — Observe
    AI->>WS: MCP tools/call { name: "observe_page", args: { action: "explore_dom" } }
    WS-->>Chat: pending_tool_calls
    Chat->>Adapter: handleToolCalls([observe request])
    Adapter->>Driver: executeQueries([{ action: "explore_dom" }])
    Driver->>Page: Scan interactive elements, assign [data-ai-id]
    Page-->>Driver: 50 elements + registered actions
    Driver-->>Adapter: ActionResult[]
    Adapter-->>Chat: MCP tools/response (DOM snapshot)
    Chat-->>WS: Tool result → backend
    WS-->>AI: DOM state injected into context

    Note over AI: Step 2 — Interact
    AI->>WS: MCP tools/call { name: "interact_with_page", args: { action: "click", selector: "[data-ai-id=\"ai-7\"]" } }
    WS-->>Chat: pending_tool_calls
    Chat->>Adapter: handleToolCalls([click request])
    Adapter->>Driver: executeInteractions([{ action: "click", selector: "..." }])
    Note over Driver: Chat panel hides
    Driver->>Page: scrollIntoView → animateCursorTo → highlightElement
    Driver->>Page: clickAnimation → dispatchEvent(PointerEvent, MouseEvent, click)
    Page-->>Driver: Action complete
    Note over Driver: 2 s pause → hide cursor → Chat panel shows
    Driver-->>Adapter: ActionResult { status: "success" }
    Adapter-->>Chat: MCP tools/response
    Chat-->>WS: Tool result
    WS-->>AI: Graph resumes

    Note over AI: Step 3 — Verify
    AI->>AI: Browser Subagent re-observes to confirm result
    AI-->>User: "Done! I clicked the Submit button."
```

---

## 3. MCP Wire Protocol (JSON-RPC 2.0)

The `McpDomAdapter` speaks the standard MCP JSON-RPC 2.0 protocol so the backend communicates over a unified, extensible wire contract.

### 3.1 Tool Discovery — `tools/list`

**Response:**
```json
{
  "jsonrpc": "2.0",
  "id": "list-001",
  "result": {
    "tools": [
      {
        "name": "observe_page",
        "description": "Explore the DOM to discover interactive elements and their selectors.",
        "inputSchema": {
          "type": "object",
          "properties": {
            "action": { "type": "string", "enum": ["explore_dom", "take_screenshot"] },
            "selector": { "type": "string" }
          },
          "required": ["action"]
        }
      },
      {
        "name": "interact_with_page",
        "description": "Execute interactions on the page such as clicking, typing, scrolling, etc.",
        "inputSchema": {
          "type": "object",
          "properties": {
            "action": { "type": "string", "enum": ["navigate", "click", "fill", "select", "check", "uncheck", "press_key", "scroll", "wait", "agent_action"] },
            "selector": { "type": "string" },
            "agent_action": { "type": "string" },
            "url": { "type": "string" },
            "text": { "type": "string" },
            "value": { "type": "string" },
            "key": { "type": "string" },
            "direction": { "type": "string", "enum": ["up", "down"] },
            "amount": { "type": "number" },
            "timeout_ms": { "type": "number" }
          },
          "required": ["action"]
        }
      }
    ]
  }
}
```

### 3.2 Tool Call — `tools/call`

**Request (observe):**
```json
{
  "jsonrpc": "2.0",
  "id": "dom-1718000000-1",
  "method": "tools/call",
  "params": {
    "name": "observe_page",
    "arguments": { "action": "explore_dom" }
  }
}
```

**Request (interact):**
```json
{
  "jsonrpc": "2.0",
  "id": "dom-1718000000-2",
  "method": "tools/call",
  "params": {
    "name": "interact_with_page",
    "arguments": {
      "action": "click",
      "selector": "[data-ai-id=\"ai-7\"]"
    }
  }
}
```

**Success Response:**
```json
{
  "jsonrpc": "2.0",
  "id": "dom-1718000000-2",
  "result": {
    "content": [
      { "type": "text", "text": "{\"status\":\"success\"}" }
    ]
  }
}
```

**Error Response:**
```json
{
  "jsonrpc": "2.0",
  "id": "dom-1718000000-2",
  "error": {
    "code": -32000,
    "message": "Element not found for selector: [data-ai-id=\"ai-99\"]"
  }
}
```

---

## 4. Component Deep Dive

### 4.1 `DomObserver` — DOM Discovery Engine

Scans the live DOM for interactive elements and merges them with registered `ActionRegistry` entries:

| Step | What it does |
|:-----|:-------------|
| 1. Query | `querySelectorAll('button, a, input, select, textarea, h1, h2, h3, [data-agent-id]')` |
| 2. Filter | Excludes elements inside the `agent-chat-root` container |
| 3. Tag | Assigns `data-ai-id="ai-N"` to each element for deterministic targeting |
| 4. Classify | Marks elements as `(visually hidden)` using the `isVisible()` utility |
| 5. Merge | Appends registered `ActionRegistry` actions as virtual `{ tag: "action" }` entries |
| 6. Cap | Returns at most **50 elements**, prioritizing visible over hidden |

**Output format** (sent to the LLM as context):
```json
[
  { "tag": "button", "text": "Submit", "selector": "[data-ai-id=\"ai-7\"]" },
  { "tag": "input",  "text": "Search...", "selector": "[data-ai-id=\"ai-12\"]" },
  { "tag": "action", "text": "Toggle dark mode", "agent_action": "toggle-theme", "category": "theme" }
]
```

### 4.2 `ActionRunner` — Execution Engine

Routes each `BrowserAction` through the appropriate execution path:

```mermaid
flowchart TD
    A["BrowserAction received"] --> B{action type?}
    B -->|agent_action| C["ActionRegistry.execute(id, params)"]
    B -->|explore_dom| D["DomObserver.exploreDom(selector)"]
    B -->|take_screenshot| E["Return 'captured natively'"]
    B -->|navigate| F["window.open(url, '_blank')"]
    B -->|scroll| G["window.scrollBy(direction, amount)"]
    B -->|wait| H["delay(timeout_ms)"]
    B -->|click / fill / select / check / uncheck / press_key| I["Requires selector"]

    I --> J["Poll up to 1.5 s for element to exist & be visible"]
    J --> K{found & visible?}
    K -->|No| L["Return error: Element not found or hidden"]
    K -->|Yes| M["scrollIntoView → animateCursorTo → highlightElement"]
    M --> N["Execute action-specific logic"]
    N -->|click| O["clickAnimation → triggerClick (PointerEvent + MouseEvent + .click())"]
    N -->|fill| P["Set value via property descriptor → dispatch input + change events"]
    N -->|select| Q["Set .value → dispatch change event"]
    N -->|check/uncheck| R["Set .checked → dispatch change event"]
    N -->|press_key| S["Dispatch keydown + keyup events"]
```

### 4.3 `VisualEffects` — AI Cursor & Feedback

Provides the "AI is visually driving the browser" experience:

| Effect | Implementation |
|:-------|:---------------|
| **Animated Cursor** | Fixed-position SVG pointer with a blue pulsing glow ring (`ai-fake-cursor`). Moves to targets with a 0.6 s cubic-bezier transition. |
| **Element Highlight** | 4 px solid `#3b82f6` outline + `0 0 15px` blue box shadow. Saves and restores original styles. |
| **Click Animation** | Scale cursor to 0.8 → back to 1.0 (150 ms each) to simulate a mouse-down press. |
| **Click Dispatch** | Fires full event chain: `pointerdown` → `mousedown` → 50 ms delay → `pointerup` → `mouseup` → `click` → native `.click()` |
| **Lifecycle** | Chat panel hides during interactions → 2 s post-action pause → cursor fades → chat panel reappears. |

### 4.4 `McpDomAdapter` — Protocol Translation Layer

Sits between the WebSocket MCP events and the `DomDriver`. Responsibilities:

1. **Translate**: Converts `McpToolCallRequest` → `BrowserAction` by extracting `params.arguments`.
2. **Route**: Splits incoming requests into `observe_page` (queries) and `interact_with_page` (interactions).
3. **Execute queries silently**: No animation, no chat visibility changes.
4. **Execute interactions with visual feedback**: Hides chat, runs cursor animation, restores chat.
5. **Wrap results**: Converts `ActionResult` → `McpToolCallResponse` with proper JSON-RPC framing.
6. **Serve tool list**: Provides `tools/list` response for dynamic tool discovery.

### 4.5 `ActionRegistry` — Custom Action Hooks

A singleton registry that lets host applications expose domain-specific actions to the AI:

```typescript
// Host application registers custom actions
actionRegistry.register({
  id: "filter-office",
  description: "Filter the map to show only office buildings",
  category: "filters",
  parameters: { category: "string" },
  handler: async (params) => { /* custom logic */ }
});
```

These actions appear in `explore_dom` output alongside real DOM elements, so the LLM can invoke them via `{ action: "agent_action", agent_action: "filter-office" }`.

---

## 5. File Structure

### 5.1 Client-Side Package (`packages/dom-driver/`)

```
packages/dom-driver/
├── package.json
├── tsconfig.json
├── tsup.config.ts
└── src/
    ├── index.ts              # Public API exports
    ├── core/                 # ActionRegistry singleton, core types, DOM visibility utils
    ├── observer/             # exploreDom, extractTableData, readConsoleErrors
    ├── actions/              # Query, interaction, navigation & visual action handlers
    ├── driver/               # Top-level executor with element polling & visual lifecycle
    ├── visual/               # Animated cursor, highlight ring, spotlight & native events
    ├── format/               # Token-dense DOM formatter for LLM context windows
    └── mcp/                  # McpDomAdapter & MCP JSON-RPC 2.0 tool schemas
```

### 5.2 Backend AI Subagent (`backend/app/chatbot/`)

```
backend/app/
├── ws_handler.py             # WebSocket MCP gateway (tools.list_request, tools.response, interaction.submit)
└── chatbot/
    ├── browser_agent.py      # make_browser_node — observe_page, interact_with_page & DOM guardrails
    ├── dom_formatter.py      # format_dom_state() & find_element_label()
    ├── response_builder.py   # Auto-dispatches queries or builds multi-select HITL confirmation cards
    └── state.py              # GraphState, latest_dom_states & dom_tools_store
```

---

## 6. Key Design Decisions

| Decision | Rationale |
|:---------|:----------|
| **In-page execution (no headless browser)** | The chat widget already runs inside the target page. Direct DOM access is faster, more transparent, and requires zero infrastructure. |
| **`data-ai-id` tagging** | Assign deterministic, stable selectors at scan time. Prevents the LLM from guessing fragile CSS selectors or XPaths. |
| **Observe-first enforcement** | The LLM system prompt and tool descriptions require calling `observe_page` before `interact_with_page`. This prevents hallucinated selectors. |
| **Visibility-aware targeting** | Elements inside closed menus/dropdowns are marked `(visually hidden)`. The LLM learns to open the parent container first. The runner also polls for 1.5 s to handle animation delays. |
| **Chat hides during interactions** | The floating chat panel would interfere with cursor animation and element targeting. Hiding it ensures the AI has unobstructed DOM access. |
| **Unified MCP wire format** | The DOM driver speaks the standard JSON-RPC 2.0 MCP protocol, keeping the backend decoupled from client driver internals. |
| **ActionRegistry for extensibility** | Host apps can register domain-specific actions (filters, theme toggles, data refreshes) without modifying the driver. The LLM discovers them through `explore_dom`. |

---

## 7. Security & Guardrails

| Guard | Description |
|:------|:------------|
| **Chat exclusion** | `isInsideChat()` filters out chat-widget elements from `explore_dom`, preventing the AI from clicking its own UI. |
| **50-element cap** | DOM snapshots are capped at 50 elements to stay within LLM context limits. |
| **Selector validation** | The LLM system prompt mandates that selectors begin with `[data-ai-id=`. The backend rejects freeform CSS selectors. |
| **Retry with empty-response detection** | If the LLM returns an empty response (no text, no tool calls), the subagent retries up to 5 times with escalating system prompts. |
| **Batched action support** | The LLM can batch multiple actions in a single `interact_with_page` call (e.g., click toggle → click menu item) to reduce round trips. |

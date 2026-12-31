# @sg-org/dom-driver

A framework-agnostic DOM automation and observation driver for exposing a live browser's DOM to LLM-powered AI agents.

The driver scans the DOM for interactive elements, tags them with unique `data-ai-id` identifiers, and executes automated interactions (clicks, inputs, scrolling, etc.) directly on the client — no backend browser instances like Puppeteer or Playwright required.

Built with pure TypeScript and DOM APIs. **Zero dependency** on React, Vue, or any frontend framework.

---

## Table of Contents

- [Key Features](#key-features)
- [Architecture Overview](#architecture-overview)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Usage Guide](#usage-guide)
  - [Exploring the DOM](#1-exploring-the-dom)
  - [Executing Interactions](#2-executing-interactions)
  - [Custom Actions (Action Registry)](#3-custom-actions-action-registry)
  - [MCP Integration](#4-integration-with-model-context-protocol-mcp)
  - [End-to-End Round-Trip Flow](#5-end-to-end-round-trip-flow)
  - [Batch Execution](#6-batch-execution)
  - [Cleanup & Teardown](#7-cleanup--teardown)
- [API Reference](#api-reference)
  - [Functions](#functions)
  - [Classes](#classes)
  - [Singletons](#singletons)
- [Data Structures & Interfaces](#data-structures--interfaces)
  - [Browser Action Types](#browser-action-types)
  - [Action Registry Types](#action-registry-types)
  - [Observer Types](#observer-types)
  - [MCP Types](#mcp-types)
- [Exports Summary](#exports-summary)

---

## Key Features

| Feature | Description |
|---|---|
| **DOM Exploration** | Parses the visible DOM, identifies interactive elements (buttons, inputs, links, ARIA roles), and assigns stable `data-ai-id` selectors. |
| **Smart Prioritization** | Sorts discovered elements by viewport visibility — in-view elements first, below-viewport next, above-viewport after, hidden last. |
| **Accessibility Aware** | Reads `aria-label`, `title`, `placeholder`, `name`, and inner text to provide accurate context to the AI. |
| **Execution Engine** | Simulates native browser interactions: clicks, typing, scrolling, key presses, checkbox toggles, dropdown selection, and slider dragging. |
| **Visual Feedback** | Animated cursor movement, element highlighting, spotlight overlays, and callout bubbles provide real-time visual feedback during automation. |
| **Action Registry** | Allows frontend applications to register semantic "custom actions" that the AI can invoke directly, bypassing raw DOM manipulation. |
| **MCP Compatibility** | Includes `McpDomAdapter` to seamlessly expose capabilities via the [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) JSON-RPC 2.0 standard. |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        @sg-org/dom-driver                       │
├────────────┬─────────────┬──────────┬──────────┬───────────────┤
│  observer/ │   actions/  │  driver/ │   mcp/   │    visual/    │
│            │             │          │          │               │
│ explore.ts │ types.ts    │executor  │adapter   │ cursor.ts     │
│ console.ts │ handlers/   │          │tools.ts  │ highlight.ts  │
│ table.ts   │  ├ query    │          │types.ts  │ spotlight.ts  │
│ types.ts   │  ├ interact │          │          │ events.ts     │
│            │  ├ navigate │          │          │               │
│            │  └ visual   │          │          │               │
├────────────┴─────────────┴──────────┼──────────┴───────────────┤
│              core/                  │         format/          │
│   registry.ts · utils.ts · types   │    dom-formatter.ts      │
└─────────────────────────────────────┴──────────────────────────┘
```

| Module | Responsibility |
|---|---|
| **`observer/`** | Scans the DOM, discovers interactive elements, extracts table data, and captures console errors. |
| **`actions/`** | Defines action type schemas and contains handler functions for queries, interactions, navigation, and visual effects. |
| **`driver/`** | Top-level executor that dispatches `BrowserAction` payloads to the appropriate handler, with element resolution and retry logic. |
| **`mcp/`** | Translates MCP JSON-RPC 2.0 tool call requests into `BrowserAction` payloads and formats results back as MCP responses. |
| **`visual/`** | Animated cursor, element highlighting, spotlight overlays, callout bubbles, and simulated event triggers (click, hover, drag). |
| **`core/`** | Action registry singleton, shared utility functions (`delay`, `isVisible`, `isInViewport`, `isInsideChat`), and core type definitions. |
| **`format/`** | Compresses discovered elements into a token-dense string format optimized for LLM context windows. |

---

## Installation

Add it to your monorepo package dependencies:

```json
{
  "dependencies": {
    "@sg-org/dom-driver": "workspace:*"
  }
}
```

Then import what you need:

```typescript
import { exploreDom, execute, McpDomAdapter, actionRegistry } from '@sg-org/dom-driver';
```

---

## Quick Start

A minimal end-to-end example: scan the page, then click a discovered button.

```typescript
import {
  exploreDom,
  clearAiIdentifiers,
  formatDomForLlm,
  execute,
} from '@sg-org/dom-driver';
import type { BrowserInteraction } from '@sg-org/dom-driver';

// Step 1 — Observe the page
clearAiIdentifiers();
const elements = exploreDom('body', ['agent-chat-root']);
const llmContext = formatDomForLlm(elements);

console.log(llmContext);
// Output (example):
// - [data-ai-id="ai-0"] <button> "Submit"
// - [data-ai-id="ai-1"] <a> "Dashboard"
// - [data-ai-id="ai-2"] <input> "Search..."
// - [action="log_out_user"] (Authentication): "Logs the user out"

// Step 2 — Interact with a discovered element
const result = await execute({
  action: 'click',
  selector: '[data-ai-id="ai-0"]',
});

console.log(result);
// { action: 'click', status: 'success' }
```

---

## Usage Guide

### 1. Exploring the DOM

Use `exploreDom()` to scan the page and discover interactive elements. The function:

1. Removes any previously assigned `data-ai-id` attributes (prevents stale selectors).
2. Queries the DOM using a comprehensive selector covering native elements, ARIA roles, focusable elements, and `[data-agent-id]` hooks.
3. Filters out elements inside the chat widget (to prevent the AI from clicking its own UI).
4. Sorts candidates by viewport priority (in-view → below viewport → above viewport → hidden).
5. Tags the top 50 elements with `data-ai-id="ai-0"` through `data-ai-id="ai-49"`.
6. Appends any registered custom actions from the Action Registry.

```typescript
import { exploreDom, clearAiIdentifiers, formatDomForLlm } from '@sg-org/dom-driver';

// Clear previous scan tags
clearAiIdentifiers();

// Explore the entire document, ignoring elements inside #agent-chat-root
const elements = exploreDom('body', ['agent-chat-root']);

// Each element in the array looks like:
// {
//   tag: 'button',
//   role: 'button',        ← only present for ARIA roles
//   text: 'Submit Form',
//   selector: '[data-ai-id="ai-0"]',
//   agent_id: 'submit-btn'  ← only present for [data-agent-id] elements
// }

// Registered actions appear at the end:
// {
//   tag: 'action',
//   text: 'Logs the user out and clears their session',
//   agent_action: 'log_out_user',
//   category: 'Authentication',
//   parameters: { reason: 'string' }
// }

// Compress into a token-efficient string for the LLM
const llmContext = formatDomForLlm(elements);
console.log(llmContext);
```

**Scoped exploration:** Pass a CSS selector as the first argument to limit the scan to a specific section of the page:

```typescript
// Only scan elements inside the sidebar
const sidebarElements = exploreDom('#sidebar');
```

**Configuration options:** Pass an optional configuration object as the third argument to control prioritization and limits:

```typescript
const customElements = exploreDom('body', ['agent-chat-root'], {
  // 'viewport' applies the cutoff limit, 'none' returns everything
  prioritizeBy: 'viewport', 
  
  // The maximum number of elements to return when prioritizeBy is 'viewport'
  exploreDomMaxElements: 50
});
```

> [!TIP]
> **Scaling context for advanced LLMs:** The default `exploreDomMaxElements` is set to 50 to balance context window size and precision. For AI models with higher capabilities and larger context windows, you can confidently increase this limit for a more comprehensive exploration experience!

### 2. Executing Interactions

The `execute()` function accepts a `BrowserAction` payload and dispatches it to the appropriate handler. For element-targeting actions, it:

1. Resolves the element via `selector`, retrying for up to 1500 ms if not immediately visible.
2. Scrolls the element into view with smooth animation.
3. Animates a virtual cursor to the element's position.
4. Applies a temporary highlight effect on the element.
5. Executes the interaction (click, fill, etc.) and returns an `ActionResult`.

```typescript
import { execute } from '@sg-org/dom-driver';
import type { BrowserInteraction, BrowserQuery } from '@sg-org/dom-driver';

// ── Click a button ───────────────────────────────────────────────
const clickResult = await execute({
  action: 'click',
  selector: '[data-ai-id="ai-3"]',
});
// → { action: 'click', status: 'success' }

// ── Type into an input field ─────────────────────────────────────
const fillResult = await execute({
  action: 'fill',
  selector: '[data-ai-id="ai-7"]',
  text: 'Hello, World!',
  clear_first: true,
});
// → { action: 'fill', status: 'success' }

// ── Select a dropdown option ─────────────────────────────────────
const selectResult = await execute({
  action: 'select',
  selector: '[data-ai-id="ai-12"]',
  value: 'option-2',
});
// → { action: 'select', status: 'success' }

// ── Press a keyboard key on an element ───────────────────────────
const keyResult = await execute({
  action: 'press_key',
  selector: '[data-ai-id="ai-7"]',
  key: 'Enter',
});
// → { action: 'press_key', status: 'success' }

// ── Toggle a checkbox ────────────────────────────────────────────
await execute({ action: 'check', selector: '[data-ai-id="ai-15"]' });
await execute({ action: 'uncheck', selector: '[data-ai-id="ai-15"]' });

// ── Scroll the page ──────────────────────────────────────────────
await execute({ action: 'scroll', direction: 'down', amount: 500 });
await execute({ action: 'scroll', scroll_to: 'bottom' });

// Scroll a specific container
await execute({
  action: 'scroll',
  selector: '[data-ai-id="ai-20"]',
  direction: 'up',
  amount: 300,
});

// ── Navigate to a URL (opens in new tab) ─────────────────────────
await execute({ action: 'navigate', url: 'https://example.com' });

// ── Pause execution ──────────────────────────────────────────────
await execute({ action: 'wait', timeout_ms: 2000 });

// ── Hover over an element ────────────────────────────────────────
await execute({ action: 'hover', selector: '[data-ai-id="ai-5"]' });

// ── Spotlight an element with a label ────────────────────────────
await execute({
  action: 'spotlight_element',
  selector: '[data-ai-id="ai-2"]',
  text: 'Click here to submit',
});

// ── Show a callout bubble ────────────────────────────────────────
await execute({
  action: 'show_callout_bubble',
  selector: '[data-ai-id="ai-9"]',
  text: 'This is the settings menu',
});

// ── Drag a slider to a value ─────────────────────────────────────
await execute({
  action: 'drag_slider',
  selector: '[data-ai-id="ai-18"]',
  value: '75',
});

// ── Explore the DOM (query action) ───────────────────────────────
const exploreResult = await execute({ action: 'explore_dom' });
// → { action: 'explore_dom', status: 'success', result: [...elements] }

// ── Read console errors ──────────────────────────────────────────
const errorResult = await execute({ action: 'read_console_errors' });
// → { action: 'read_console_errors', status: 'success', result: [...errors] }

// ── Extract table data ──────────────────────────────────────────
const tableResult = await execute({
  action: 'extract_table_data',
  selector: '[data-ai-id="ai-25"]',
});
// → { action: 'extract_table_data', status: 'success', result: [[...rows]] }
```

**Error handling:** When an action fails, the result contains `status: 'error'` with a descriptive `message`:

```typescript
const result = await execute({
  action: 'click',
  selector: '[data-ai-id="ai-99"]',
});

if (result.status === 'error') {
  console.error(result.message);
  // "Element not found for selector: [data-ai-id="ai-99"]"
  // or
  // "Element '[data-ai-id="ai-99"]' is visually hidden (e.g., inside a closed menu).
  //  You must click the button to open/reveal it first."
}
```

### 3. Custom Actions (Action Registry)

The **Action Registry** lets you give the AI semantic shortcuts to execute application logic directly, bypassing raw DOM manipulation. This is ideal for:

- Multi-step workflows (e.g., "log out" that clears tokens, redirects, and resets state)
- Actions on elements that are hard to target (tiny icons, deeply nested menus)
- Business logic that doesn't map cleanly to DOM interactions

#### Registering Actions

```typescript
import { actionRegistry } from '@sg-org/dom-driver';

// Register a single action
actionRegistry.register({
  id: 'log_out_user',
  category: 'Authentication',
  description: 'Logs the user out and clears their session',
  handler: async () => {
    auth.logout();
    window.location.href = '/login';
  },
});

// Register an action with parameters
actionRegistry.register({
  id: 'filter_by_category',
  category: 'Filters',
  description: 'Filters the product list by a given category name',
  parameters: { category: 'string' },
  selector: '#filter-panel',  // optional: used for cursor animation
  handler: async (params) => {
    const category = params?.category as string;
    store.dispatch(setFilter(category));
  },
});

// Register multiple actions at once
actionRegistry.registerAll([
  {
    id: 'toggle_dark_mode',
    category: 'Theme',
    description: 'Toggles between light and dark mode',
    handler: () => { document.body.classList.toggle('dark'); },
  },
  {
    id: 'export_csv',
    category: 'Data',
    description: 'Exports the current table data as a CSV file',
    handler: async () => { await exportService.downloadCsv(); },
  },
]);
```

#### How the AI Sees Registered Actions

When `exploreDom()` runs, registered actions are appended to the element list as virtual entries:

```
- [data-ai-id="ai-0"] <button> "Submit"
- [data-ai-id="ai-1"] <input> "Search..."
- [action="log_out_user"] (Authentication): "Logs the user out and clears their session"
- [action="filter_by_category"] (Filters): "Filters the product list by a given category name"
```

The AI can trigger them with `agent_action`:

```typescript
await execute({ action: 'agent_action', agent_action: 'log_out_user' });

await execute({
  action: 'agent_action',
  agent_action: 'filter_by_category',
  category: 'Electronics',  // passed to the handler as params
});
```

#### Managing the Registry

```typescript
// Check if an action exists
actionRegistry.has('log_out_user');  // → true

// Get a specific action definition
const action = actionRegistry.get('log_out_user');

// Get all registered actions
const allActions = actionRegistry.getAll();

// Unregister a single action
actionRegistry.unregister('log_out_user');

// Unregister multiple actions
actionRegistry.unregisterAll(['toggle_dark_mode', 'export_csv']);

// Clear all registered actions
actionRegistry.clear();

// Manually execute a registered action (bypassing the driver)
const result = await actionRegistry.execute('filter_by_category', {
  category: 'Electronics',
});
```

### 4. Integration with Model Context Protocol (MCP)

The `McpDomAdapter` translates standard MCP JSON-RPC 2.0 tool call requests into `BrowserAction` payloads, executes them, and formats results back as MCP responses. It exposes two tools:

| MCP Tool | Maps To | Purpose |
|---|---|---|
| `observe_page` | `executeQueries()` | Read-only observation (no UI hiding needed) |
| `interact_with_page` | `executeInteractions()` | Mutating interactions (temporarily hides chat UI) |

#### Basic Usage

```typescript
import { McpDomAdapter } from '@sg-org/dom-driver';

const mcpAdapter = new McpDomAdapter({
  // Optionally ignore specific IDs globally across all MCP calls
  ignoreElementIds: ['agent-chat-root'],
  
  // Optionally override global exploration limits
  exploreDomOptions: {
    prioritizeBy: 'viewport',
    exploreDomMaxElements: 50,
  }
});
// Get the list of available tools (for MCP tools/list response)
const toolList = mcpAdapter.getToolList('request-001');
// Returns McpToolListResponse with observe_page and interact_with_page schemas

// Handle an incoming MCP tool call
const responses = await mcpAdapter.handleToolCalls([
  {
    jsonrpc: '2.0',
    id: 'call-001',
    method: 'tools/call',
    params: {
      name: 'observe_page',
      arguments: { action: 'explore_dom' },
    },
  },
]);

console.log(responses[0].result?.content[0].text);
// "- [data-ai-id="ai-0"] <button> "Submit"\n- [data-ai-id="ai-1"] ..."
```

#### Handling Interactions with UI Visibility

When the agent interacts with the page, you typically want to hide the chat widget to avoid obstructing elements. The `onVisibilityRequest` callback handles this:

```typescript
const responses = await mcpAdapter.handleToolCalls(
  [
    {
      jsonrpc: '2.0',
      id: 'call-002',
      method: 'tools/call',
      params: {
        name: 'interact_with_page',
        arguments: { action: 'click', selector: '[data-ai-id="ai-3"]' },
      },
    },
  ],
  (visible) => {
    // Called with `false` before interactions start, `true` after they finish
    chatWidget.style.display = visible ? 'block' : 'none';
  },
);
```

#### Handling Multiple Tool Calls

The adapter automatically batches queries and interactions separately:

```typescript
const responses = await mcpAdapter.handleToolCalls([
  // This is executed as a query (no UI hiding)
  {
    jsonrpc: '2.0', id: '1', method: 'tools/call',
    params: { name: 'observe_page', arguments: { action: 'explore_dom' } },
  },
  // These are executed as sequential interactions (UI hidden during execution)
  {
    jsonrpc: '2.0', id: '2', method: 'tools/call',
    params: { name: 'interact_with_page', arguments: { action: 'click', selector: '[data-ai-id="ai-0"]' } },
  },
  {
    jsonrpc: '2.0', id: '3', method: 'tools/call',
    params: { name: 'interact_with_page', arguments: { action: 'fill', selector: '[data-ai-id="ai-1"]', text: 'test' } },
  },
]);
// Returns 3 McpToolCallResponse objects, one for each request
```

<details>
<summary><strong>View Tool List Response Example</strong></summary>

```json
{
  "jsonrpc": "2.0",
  "id": "request-id",
  "result": {
    "tools": [
      {
        "name": "observe_page",
        "description": "Explore the DOM to discover interactive elements and their selectors. Use this first before interacting with the page.",
        "inputSchema": {
          "type": "object",
          "properties": {
            "action": {
              "type": "string",
              "enum": ["explore_dom", "take_screenshot", "extract_table_data", "read_console_errors"],
              "description": "The type of observation to perform."
            },
            "selector": {
              "type": "string",
              "description": "Optional CSS selector to scope the observation."
            }
          },
          "required": ["action"]
        }
      },
      {
        "name": "interact_with_page",
        "description": "Execute interactions on the page such as clicking, typing, scrolling, etc. Only use after observing the page.",
        "inputSchema": {
          "type": "object",
          "properties": {
            "action": {
              "type": "string",
              "enum": ["navigate", "click", "hover", "spotlight_element", "drag_slider", "show_callout_bubble", "fill", "select", "check", "uncheck", "press_key", "scroll", "wait", "agent_action"],
              "description": "The type of interaction to perform."
            },
            "selector": {
              "type": "string",
              "description": "The exact selector obtained from observe_page. Must begin with '[data-ai-id='."
            },
            "agent_action": {
              "type": "string",
              "description": "The registered action ID to invoke directly. Required when action is agent_action."
            },
            "url": { "type": "string", "description": "URL to navigate to. Required for navigate action." },
            "text": { "type": "string", "description": "Text to type for fill action, or text/label for show_callout_bubble and spotlight_element." },
            "value": { "type": "string", "description": "Value to set (e.g. for drag_slider or select). Required for select and drag_slider actions." },
            "key": { "type": "string", "description": "Key to press. Required for press_key action." },
            "direction": { "type": "string", "enum": ["up", "down"], "description": "Scroll direction." },
            "amount": { "type": "number", "description": "Scroll amount in pixels." },
            "scroll_to": { "type": "string", "enum": ["top", "bottom"], "description": "Scroll directly to top or bottom of the page or container." },
            "timeout_ms": { "type": "number", "description": "Wait timeout in milliseconds." },
            "reason": { "type": "string", "description": "Optional explanation of why the action is being performed, shown to the user in approval prompts." }
          },
          "required": ["action"]
        }
      }
    ]
  }
}
```

</details>

### 5. End-to-End Round-Trip Flow

The dom-driver runs **in the browser**, not on the server. The `McpDomAdapter` is designed so that **all formatting happens inside the driver** — the browser acts as a pure transport bridge that forwards pre-formatted `McpToolCallResponse[]` objects back to the backend without any additional processing.

> **Architecture note:** The browser never needs to format, parse, or transform tool results. `McpDomAdapter.handleToolCalls()` takes in `McpToolCallRequest[]` and returns fully-formed `McpToolCallResponse[]`. The browser's only job is to forward them over the WebSocket.

#### Sequence Diagram

```
┌──────────┐         ┌──────────────┐         ┌──────────────────────────────┐
│  Backend │         │  WebSocket   │         │         Browser (Frontend)    │
│  (LLM)   │         │  Transport   │         │                              │
│          │         │              │         │  ┌─────────────┐  ┌───────┐  │
│          │         │              │         │  │McpDomAdapter│  │  DOM  │  │
└────┬─────┘         └──────┬───────┘         │  └──────┬──────┘  └───┬───┘  │
     │                      │                 │         │             │      │
     │  1. LLM emits tool   │                 │         │             │      │
     │     call requests    │                 │         │             │      │
     │─────────────────────>│                 │         │             │      │
     │                      │  2. tools.execute         │             │      │
     │                      │─────────────────┼────────>│             │      │
     │                      │                 │         │             │      │
     │                      │                 │         │ 3. scan /   │      │
     │                      │                 │         │    execute  │      │
     │                      │                 │         │────────────>│      │
     │                      │                 │         │<────────────│      │
     │                      │                 │         │             │      │
     │                      │                 │   4. Format results   │      │
     │                      │                 │      into McpToolCall │      │
     │                      │                 │      Response[] ──┐  │      │
     │                      │                 │                   │  │      │
     │                      │  5. tools.response (just forward)   │  │      │
     │                      │<────────────────┼───────────────────┘  │      │
     │                      │                 │                      │      │
     │  6. LLM receives     │                 │                      │      │
     │     tool results     │                 │                      │      │
     │<─────────────────────│                 │                      │      │
     │                      │                 └──────────────────────┘      │
```

#### The Browser is Just a Passthrough

The key design principle: **the browser does zero formatting work**. Here's the minimal integration code:

```typescript
import { McpDomAdapter } from '@sg-org/dom-driver';
import type { McpToolCallRequest, McpToolCallResponse } from '@sg-org/dom-driver';

const adapter = new McpDomAdapter();

// This is ALL the browser needs to do:
async function onToolCallsReceived(
  requests: McpToolCallRequest[],
  sendResponse: (responses: McpToolCallResponse[]) => void,
): Promise<void> {
  // 1. Hand requests to the driver (it does ALL the work)
  const responses = await adapter.handleToolCalls(requests, (visible) => {
    document.getElementById('chat-panel')!.hidden = !visible;
  });

  // 2. Forward the pre-formatted responses — no transformation needed
  sendResponse(responses);
}
```

What `McpDomAdapter.handleToolCalls()` does internally (you don't need to implement any of this):

| Step | What happens inside the driver | You implement |
|---|---|---|
| Categorize requests | Splits into `observe_page` queries and `interact_with_page` interactions | — |
| Execute queries | Calls `exploreDom()`, `extractTableData()`, `readConsoleErrors()`, etc. | — |
| Execute interactions | Resolves elements, animates cursor, performs clicks/fills/scrolls | — |
| Format for LLM | Calls `formatDomForLlm()` to compress elements into token-dense text | — |
| Build MCP responses | Wraps results in `McpToolCallResponse` with proper `jsonrpc`, `id`, and `content` | — |
| **Return** | `McpToolCallResponse[]` — ready to send directly over the wire | **Just forward it** |

#### WebSocket Message Format

**Incoming** (`tools.execute` — server → client):

```json
{
  "type": "tools.execute",
  "payload": {
    "message_id": "msg-abc-123",
    "requests": [
      {
        "jsonrpc": "2.0",
        "id": "call-001",
        "method": "tools/call",
        "params": {
          "name": "observe_page",
          "arguments": { "action": "explore_dom" }
        }
      }
    ]
  }
}
```

**Outgoing** (`tools.response` — client → server, forwarded as-is from the driver):

```json
{
  "type": "tools.response",
  "payload": {
    "conversation_id": "conv-xyz",
    "message_id": "msg-abc-123",
    "responses": [
      {
        "jsonrpc": "2.0",
        "id": "call-001",
        "result": {
          "content": [
            {
              "type": "text",
              "text": "- [data-ai-id=\"ai-0\"] <button> \"Submit\"\n- [data-ai-id=\"ai-1\"] <a> \"Dashboard\"\n- [action=\"log_out_user\"] (Auth): \"Logs the user out\""
            }
          ]
        }
      }
    ]
  }
}
```

The `responses` array is the exact output from `McpDomAdapter.handleToolCalls()` — no transformation required.

#### Interaction Result Example

For `interact_with_page` tool calls, the driver formats the `ActionResult` as JSON text inside the MCP content block:

```json
{
  "jsonrpc": "2.0",
  "id": "call-002",
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"action\": \"click\",\n  \"status\": \"success\"\n}"
      }
    ]
  }
}
```

#### Auto-Observation After Interactions

In the `agent-chat` package, the `McpOrchestrator` automatically re-scans the DOM after interactions complete. This means the LLM gets an updated view of the page without needing to issue a separate `observe_page` call:

```typescript
// After executing interactions, wait for React to re-render then re-scan
const hasInteractions = requests.some(r => r.params.name === 'interact_with_page');
if (hasInteractions) {
  await new Promise(resolve => setTimeout(resolve, 600));
  const updatedElements = exploreDom();
  // The updated DOM snapshot is available for the next LLM turn
}
```

#### WebSocket Event Types Summary

| Direction | Event Type | Payload | Description |
|---|---|---|---|
| Server → Client | `tools.execute` | `{ message_id, requests: McpToolCallRequest[] }` | Backend asks the browser to execute tool calls |
| Client → Server | `tools.response` | `{ conversation_id, message_id, responses: McpToolCallResponse[] }` | Browser forwards driver results back to backend |
| Server → Client | `tools.list_request` | `{ conversation_id }` | Backend asks the browser for its available tools |
| Client → Server | *(tool list response)* | `McpToolListResponse` | Browser forwards `McpDomAdapter.getToolList()` output |

### 6. Batch Execution

For running multiple actions in sequence, use the batch execution functions:

```typescript
import { executeQueries, executeInteractions } from '@sg-org/dom-driver';

// Execute multiple queries (no UI hiding)
const queryResults = await executeQueries([
  { action: 'explore_dom' },
  { action: 'read_console_errors' },
]);

// Execute multiple interactions sequentially (hides UI during execution)
const interactionResults = await executeInteractions(
  [
    { action: 'click', selector: '[data-ai-id="ai-0"]' },
    { action: 'fill', selector: '[data-ai-id="ai-1"]', text: 'Hello' },
    { action: 'press_key', selector: '[data-ai-id="ai-1"]', key: 'Enter' },
  ],
  (visible) => {
    // Called with `false` before execution, `true` after all actions complete
    document.getElementById('chat-panel')!.hidden = !visible;
  },
);
```

> **Note:** `executeInteractions` automatically hides the cursor and waits 2 seconds after all actions complete before restoring UI visibility.

### 7. Cleanup & Teardown

```typescript
import { clearAiIdentifiers, destroyDom } from '@sg-org/dom-driver';

// Remove all data-ai-id attributes (useful before a fresh scan)
clearAiIdentifiers();

// Full cleanup: destroy cursor, clear spotlights, and remove all AI identifiers
destroyDom();
```

---

## API Reference

### Functions

#### `execute(action, chatRootId?)`

The primary entry point for executing any browser action.

| Parameter | Type | Default | Description |
|---|---|---|---|
| `action` | `BrowserAction` | — | The action payload to execute. |
| `chatRootId` | `string` | `'agent-chat-root'` | ID of the chat widget root element to exclude from scans. |
| **Returns** | `Promise<ActionResult>` | — | The result of the action execution. |

**Behavior:**
1. Clears any active spotlight (unless the action itself is a spotlight/callout).
2. Delegates to the appropriate handler based on `action.action`.
3. For element-targeting actions: resolves the element, scrolls into view, animates cursor, highlights, then executes.
4. Returns `{ status: 'error', message: '...' }` if the element is not found or is visually hidden.

---

#### `executeQueries(queries, chatRootId?)`

Executes multiple query actions in sequence. Errors in individual queries are caught and returned as error results without aborting the batch.

| Parameter | Type | Default | Description |
|---|---|---|---|
| `queries` | `BrowserAction[]` | — | Array of query actions to execute. |
| `chatRootId` | `string` | `'agent-chat-root'` | Chat widget root ID. |
| **Returns** | `Promise<ActionResult[]>` | — | Array of results, one per query. |

---

#### `executeInteractions(interactions, onVisibilityRequest?, chatRootId?)`

Executes multiple interaction actions in sequence with UI visibility management.

| Parameter | Type | Default | Description |
|---|---|---|---|
| `interactions` | `BrowserAction[]` | — | Array of interaction actions. |
| `onVisibilityRequest` | `(visible: boolean) => void` | `undefined` | Callback invoked with `false` before execution and `true` after completion. |
| `chatRootId` | `string` | `'agent-chat-root'` | Chat widget root ID. |
| **Returns** | `Promise<ActionResult[]>` | — | Array of results, one per interaction. |

**Behavior:** After all interactions complete, waits 2 seconds, hides the cursor, then invokes `onVisibilityRequest(true)`.

---

#### `exploreDom(selector?, chatRootId?)`

Scans the DOM for interactive elements, assigns `data-ai-id` tags, and returns a structured array.

| Parameter | Type | Default | Description |
|---|---|---|---|
| `selector` | `string` | `undefined` (entire document) | CSS selector to scope the exploration. |
| `chatRootId` | `string` | `'agent-chat-root'` | ID of the chat widget to exclude. |
| **Returns** | `unknown[]` | — | Array of discovered element descriptors and registered actions. |

**Element descriptor shape:**
```typescript
{
  tag: string;           // HTML tag name (e.g., 'button', 'input', 'a')
  role?: string;         // ARIA role if present (e.g., 'button', 'tab')
  text: string;          // Accessible label (aria-label > title > textContent > value > placeholder > name)
  selector: string;      // Assigned selector, e.g., '[data-ai-id="ai-0"]'
  agent_id?: string;     // Value of data-agent-id attribute, if present
}
```

**Registered action shape (appended at end):**
```typescript
{
  tag: 'action';
  text: string;               // Action description
  agent_action: string;       // Action ID
  category?: string;          // Action category
  parameters?: Record<string, string>; // Parameter schema hints
}
```

---

#### `clearAiIdentifiers(root?)`

Removes all `data-ai-id` attributes from the DOM, cleaning up selectors from previous scans.

| Parameter | Type | Default | Description |
|---|---|---|---|
| `root` | `Document \| Element` | `document` | The DOM node to scope the cleanup to. |

---

#### `formatDomForLlm(elements)`

Compresses the array of discovered elements into a token-dense string format optimized for LLM context windows.

| Parameter | Type | Description |
|---|---|---|
| `elements` | `unknown[]` | Array returned by `exploreDom()`. |
| **Returns** | `string` | Formatted string, one element per line. |

**Output format:**

```
- [data-ai-id="ai-0"] <button> "Submit Form"
- [data-ai-id="ai-1"] <input> "Search..."
- [data-ai-id="ai-2"] <a> "Dashboard" (agent-id: nav-dashboard)
- [data-ai-id="ai-3"] <div role="tab"> "Settings"
- [action="log_out_user"] (Authentication): "Logs the user out"
```

Returns `'No interactive elements found on the page.'` when the array is empty.

---

#### `destroyDom()`

Full cleanup: destroys the virtual cursor, clears all spotlight overlays, and removes all `data-ai-id` attributes.

---

#### Utility Functions

| Function | Signature | Description |
|---|---|---|
| `delay` | `(ms: number) => Promise<void>` | Delays execution for the specified number of milliseconds. |
| `isInsideChat` | `(el: HTMLElement, chatRootId: string) => boolean` | Returns `true` if the element is a descendant of the chat widget root. |
| `isVisible` | `(el: HTMLElement) => boolean` | Returns `true` if the element is visually visible (checks `display`, `visibility`, `opacity`, `overflow`, and bounding rect). |
| `isInViewport` | `(el: HTMLElement) => boolean` | Returns `true` if the element's bounding rect intersects the current browser viewport. |

---

### Classes

#### `McpDomAdapter`

Bridges MCP JSON-RPC 2.0 requests to the DOM driver.

##### `constructor()`

Creates a new adapter instance. No configuration required.

##### `handleToolCalls(requests, onVisibilityRequest?)`

Processes an array of MCP tool call requests and returns **fully-formed JSON-RPC 2.0 responses** ready to send directly over the wire. No additional formatting or wrapping is needed — the return value can be serialized with `JSON.stringify()` and sent back to the backend as-is.

| Parameter | Type | Description |
|---|---|---|
| `requests` | `McpToolCallRequest[]` | Array of MCP JSON-RPC 2.0 tool call requests. |
| `onVisibilityRequest` | `(visible: boolean) => void` | Optional callback for toggling chat UI visibility during interactions. |
| **Returns** | `Promise<McpToolCallResponse[]>` | Array of **JSON-RPC 2.0 formatted** MCP responses, one per request. |

**Processing order:**
1. Categorizes requests into queries (`observe_page`) and interactions (`interact_with_page`).
2. Executes all queries first via `executeQueries()`.
3. Executes all interactions via `executeInteractions()`.
4. For `observe_page` results, formats output through `formatDomForLlm()` and wraps in a JSON-RPC 2.0 response.
5. For `interact_with_page` results, serializes the `ActionResult` as JSON text and wraps in a JSON-RPC 2.0 response.
6. For unknown tool names, returns a JSON-RPC 2.0 error response with code `-32601`.

**Return value example** — this is what you get back (already JSON-RPC 2.0, ready to forward):

```typescript
const responses = await adapter.handleToolCalls(requests);

// responses[0] for an observe_page call:
// {
//   jsonrpc: '2.0',                         ← JSON-RPC 2.0 envelope
//   id: 'call-001',                         ← matches the request id
//   result: {
//     content: [{
//       type: 'text',
//       text: '- [data-ai-id="ai-0"] <button> "Submit"\n- ...'  ← LLM-ready text
//     }]
//   }
// }

// responses[1] for an interact_with_page call:
// {
//   jsonrpc: '2.0',
//   id: 'call-002',
//   result: {
//     content: [{
//       type: 'text',
//       text: '{"action":"click","status":"success"}'  ← ActionResult as JSON
//     }]
//   }
// }

// responses[2] for an unknown tool:
// {
//   jsonrpc: '2.0',
//   id: 'call-003',
//   error: { code: -32601, message: 'Tool not found: unknown_tool' }
// }

// Just forward — no formatting needed:
sendToBackend(responses);
```

##### `getToolList(requestId)`

Returns a **JSON-RPC 2.0 formatted** `McpToolListResponse` containing the schemas for `observe_page` and `interact_with_page`. This response is ready to send directly to the backend.

| Parameter | Type | Description |
|---|---|---|
| `requestId` | `string` | The JSON-RPC request ID to include in the response. |
| **Returns** | `McpToolListResponse` | JSON-RPC 2.0 formatted tool list response. |

---

### Singletons

#### `actionRegistry`

A global `ActionRegistry` instance for registering custom high-level actions.

| Method | Signature | Description |
|---|---|---|
| `register` | `(action: ActionDefinition) => void` | Registers an action. Warns on overwrite. |
| `registerAll` | `(actions: ActionDefinition[]) => void` | Registers multiple actions at once. |
| `get` | `(id: string) => ActionDefinition \| undefined` | Returns the action definition for the given ID. |
| `has` | `(id: string) => boolean` | Returns `true` if an action with the given ID is registered. |
| `getAll` | `() => ActionDefinition[]` | Returns all registered action definitions. |
| `execute` | `(id: string, params: Record<string, unknown>) => Promise<unknown>` | Executes a registered action's handler. Throws if not found. |
| `unregister` | `(id: string) => void` | Removes a registered action. |
| `unregisterAll` | `(ids: string[]) => void` | Removes multiple registered actions. |
| `clear` | `() => void` | Removes all registered actions. |

---

## Data Structures & Interfaces

### Browser Action Types

#### `ActionType`

Union of all supported action identifiers.

```typescript
type ActionType = QueryActionType | InteractionActionType;
```

#### `QueryActionType`

Read-only actions that observe state without mutating the page.

```typescript
type QueryActionType =
  | 'explore_dom'          // Discover interactive elements
  | 'take_screenshot'      // Capture visual state
  | 'extract_table_data'   // Parse table elements into structured data
  | 'read_console_errors'; // Return recent browser console errors
```

#### `InteractionActionType`

Actions that simulate user interactions and mutate the page.

```typescript
type InteractionActionType =
  | 'navigate'             // Open a URL in a new tab
  | 'click'                // Click an element
  | 'hover'                // Hover over an element
  | 'spotlight_element'    // Apply a spotlight overlay with optional label
  | 'drag_slider'          // Set a slider/range input to a value
  | 'show_callout_bubble'  // Show a floating callout bubble near an element
  | 'fill'                 // Type text into an input/textarea
  | 'select'               // Set the value of a <select> dropdown
  | 'check'                // Check a checkbox
  | 'uncheck'              // Uncheck a checkbox
  | 'press_key'            // Dispatch keydown/keyup events
  | 'scroll'               // Scroll the page or a container
  | 'wait'                 // Pause execution for a duration
  | 'agent_action';        // Trigger a registered custom action
```

#### `BrowserQuery`

Payload for read-only query actions.

```typescript
interface BrowserQuery {
  action: QueryActionType;
  selector?: string;        // CSS selector to scope the query
}
```

#### `BrowserInteraction`

Payload for mutating interaction actions.

```typescript
interface BrowserInteraction {
  action: InteractionActionType;

  // ── Element Targeting ──────────────────────────────────────────
  selector?: string;               // CSS selector (usually [data-ai-id="..."])

  // ── Custom Action ──────────────────────────────────────────────
  agent_action?: string;           // Registry action ID (for action: 'agent_action')

  // ── Navigation ─────────────────────────────────────────────────
  url?: string;                    // URL to navigate to
  wait_until?: 'load' | 'domcontentloaded' | 'networkidle0';
  wait_for_navigation?: boolean;

  // ── Text Input ─────────────────────────────────────────────────
  text?: string;                   // Text to type, or label for callout/spotlight
  clear_first?: boolean;           // Clear input before typing (for 'fill')

  // ── Value Selection ────────────────────────────────────────────
  value?: string;                  // Value for 'select' or 'drag_slider'

  // ── Keyboard ───────────────────────────────────────────────────
  key?: string;                    // Key name for 'press_key' (e.g., 'Enter', 'Escape')

  // ── Scrolling ──────────────────────────────────────────────────
  direction?: 'up' | 'down';      // Scroll direction
  amount?: number;                 // Scroll amount in pixels (defaults to 85% of viewport)
  scroll_to?: 'top' | 'bottom';   // Jump directly to top/bottom

  // ── Timing ─────────────────────────────────────────────────────
  timeout_ms?: number;             // Milliseconds to wait (for 'wait')

  // ── Context ────────────────────────────────────────────────────
  reason?: string;                 // Explanation shown in approval prompts
}
```

#### `BrowserAction`

The union type accepted by `execute()`.

```typescript
type BrowserAction = BrowserQuery | BrowserInteraction;
```

#### Action–Parameter Reference

| Action | Required Parameters | Optional Parameters |
|---|---|---|
| `explore_dom` | — | `selector` |
| `take_screenshot` | — | — |
| `extract_table_data` | `selector` | — |
| `read_console_errors` | — | — |
| `navigate` | `url` | `wait_until`, `wait_for_navigation` |
| `click` | `selector` | `reason` |
| `hover` | `selector` | — |
| `fill` | `selector`, `text` | `clear_first`, `reason` |
| `select` | `selector`, `value` | `reason` |
| `check` | `selector` | `reason` |
| `uncheck` | `selector` | `reason` |
| `press_key` | `selector`, `key` | `reason` |
| `scroll` | — | `selector`, `direction`, `amount`, `scroll_to` |
| `wait` | — | `timeout_ms` (default: 1000ms) |
| `spotlight_element` | `selector` | `text` |
| `show_callout_bubble` | `selector`, `text` | — |
| `drag_slider` | `selector`, `value` | — |
| `agent_action` | `agent_action` | *(any additional params passed to handler)* |

---

### Action Registry Types

#### `ActionDefinition`

Defines a custom action that can be registered and invoked by the AI agent.

```typescript
interface ActionDefinition {
  /** Unique identifier, e.g. "filter-office", "toggle-theme" */
  id: string;

  /** Human-readable description — the LLM sees this via explore_dom */
  description: string;

  /** Optional grouping hint, e.g. "filters", "navigation", "theme" */
  category?: string;

  /** Parameter schema hint for the LLM, e.g. { category: "string" } */
  parameters?: Record<string, string>;

  /** Optional CSS selector for visual feedback (cursor animation target) */
  selector?: string;

  /** The handler function that runs when the action is triggered */
  handler: (
    params?: Record<string, unknown>,
    context?: unknown,
  ) => Promise<void> | void;
}
```

#### `ActionResult`

Returned by `execute()` and batch execution functions.

```typescript
interface ActionResult {
  /** The action type that was executed */
  action: string;

  /** Whether the action succeeded or failed */
  status: 'success' | 'error';

  /** Error message when status is 'error' */
  message?: string;

  /** Data payload for query actions (e.g., discovered elements, table data) */
  result?: unknown;
}
```

---

### Observer Types

#### `CandidateElement`

Internal representation of a discovered DOM element during scanning. Used by `exploreDom()` for sorting and filtering before the final output is constructed.

```typescript
interface CandidateElement {
  el: HTMLElement;        // Reference to the actual DOM element
  tag: string;            // Lowercase tag name (e.g., 'button', 'a')
  role?: string;          // ARIA role attribute value
  text: string;           // Accessible text (max 100 chars)
  isElVisible: boolean;   // Whether the element passes visibility checks
  inView: boolean;        // Whether the element is in the current viewport
  rect: DOMRect;          // Bounding client rect for position sorting
  agentId?: string;       // Value of data-agent-id attribute
}
```

#### `INTERACTIVE_SELECTOR`

A comprehensive CSS selector string used to discover interactive elements. Covers:

| Category | Selectors |
|---|---|
| **Native elements** | `button`, `a[href]`, `input`, `select`, `textarea`, `summary`, `details`, `label[for]` |
| **Headings** | `h1`, `h2`, `h3` |
| **ARIA roles** | `[role="button"]`, `[role="link"]`, `[role="checkbox"]`, `[role="menuitem"]`, `[role="menuitemcheckbox"]`, `[role="menuitemradio"]`, `[role="tab"]`, `[role="switch"]`, `[role="combobox"]`, `[role="option"]`, `[role="radio"]`, `[role="textbox"]`, `[role="searchbox"]` |
| **Focusable** | `[tabindex]:not([tabindex="-1"])` |
| **Editable** | `[contenteditable="true"]` |
| **Custom hooks** | `[data-agent-id]` |

---

### MCP Types

#### `McpToolCallRequest`

An incoming MCP JSON-RPC 2.0 request for a tool call.

```typescript
interface McpToolCallRequest {
  jsonrpc: '2.0';
  id: string;
  method: 'tools/call';
  params: {
    name: string;                        // Tool name: 'observe_page' or 'interact_with_page'
    arguments: Record<string, unknown>;  // Tool input arguments
  };
}
```

#### `McpToolCallResponse`

A **JSON-RPC 2.0 compliant** response returned by `McpDomAdapter.handleToolCalls()`. This is the exact format that gets sent back to the backend — the driver builds these responses internally, so you never need to construct them yourself.

```typescript
interface McpToolCallResponse {
  jsonrpc: '2.0';           // JSON-RPC version — always '2.0'
  id: string;               // Matches the request id — for correlation

  /** Present on success — contains the tool output */
  result?: {
    content: McpContentItem[];   // Array of content blocks (text, image, etc.)
    isError?: boolean;           // If true, the content describes an error
  };

  /** Present on failure — standard JSON-RPC error object */
  error?: {
    code: number;       // JSON-RPC error code (e.g., -32601 = tool not found)
    message: string;    // Human-readable error description
    data?: unknown;     // Optional additional error data
  };
}
```

**Serialized JSON examples** — this is what gets sent over the wire:

<details>
<summary><strong>Success response (observe_page)</strong></summary>

```json
{
  "jsonrpc": "2.0",
  "id": "call-001",
  "result": {
    "content": [
      {
        "type": "text",
        "text": "- [data-ai-id=\"ai-0\"] <button> \"Submit\"\n- [data-ai-id=\"ai-1\"] <a> \"Dashboard\"\n- [action=\"log_out\"] (Auth): \"Log out\""
      }
    ]
  }
}
```

</details>

<details>
<summary><strong>Success response (interact_with_page)</strong></summary>

```json
{
  "jsonrpc": "2.0",
  "id": "call-002",
  "result": {
    "content": [
      {
        "type": "text",
        "text": "{\n  \"action\": \"click\",\n  \"status\": \"success\"\n}"
      }
    ]
  }
}
```

</details>

<details>
<summary><strong>Error response (unknown tool)</strong></summary>

```json
{
  "jsonrpc": "2.0",
  "id": "call-003",
  "error": {
    "code": -32601,
    "message": "Tool not found: unknown_tool"
  }
}
```

</details>

#### `McpContentItem`

A single content block within an MCP response.

```typescript
interface McpContentItem {
  type: 'text' | 'image' | 'resource';
  text?: string;       // Text content (for type: 'text')
  data?: string;       // Base64-encoded data (for type: 'image')
  mimeType?: string;   // MIME type (for type: 'image' or 'resource')
}
```

#### `McpToolDefinition`

Schema definition for a tool exposed via MCP.

```typescript
interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}
```

#### `McpToolListResponse`

The response format for MCP `tools/list` requests.

```typescript
interface McpToolListResponse {
  jsonrpc: '2.0';
  id: string;
  result: {
    tools: McpToolDefinition[];
  };
}
```

---

## Exports Summary

All public exports from the package entry point:

### Functions

| Export | Source Module | Description |
|---|---|---|
| `execute` | `driver/` | Execute a single `BrowserAction`. |
| `executeQueries` | `driver/` | Execute multiple queries in sequence. |
| `executeInteractions` | `driver/` | Execute multiple interactions with UI visibility management. |
| `destroyDom` | `driver/` | Full cleanup (cursor, spotlights, AI identifiers). |
| `exploreDom` | `observer/` | Scan the DOM and discover interactive elements. |
| `clearAiIdentifiers` | `observer/` | Remove all `data-ai-id` attributes. |
| `formatDomForLlm` | `format/` | Compress elements into a token-dense string. |
| `delay` | `core/` | Promise-based delay. |
| `isInsideChat` | `core/` | Check if an element is inside the chat widget. |
| `isVisible` | `core/` | Check if an element is visually visible. |
| `isInViewport` | `core/` | Check if an element is in the viewport. |

### Classes

| Export | Source Module | Description |
|---|---|---|
| `McpDomAdapter` | `mcp/` | MCP JSON-RPC 2.0 adapter for the DOM driver. |

### Singletons

| Export | Source Module | Description |
|---|---|---|
| `actionRegistry` | `core/` | Global action registry instance. |

### Types

| Export | Source Module | Description |
|---|---|---|
| `ActionDefinition` | `core/` | Custom action definition schema. |
| `ActionResult` | `core/` | Action execution result. |
| `ActionType` | `actions/` | Union of all action identifiers. |
| `QueryActionType` | `actions/` | Read-only action identifiers. |
| `InteractionActionType` | `actions/` | Mutating action identifiers. |
| `BrowserAction` | `actions/` | Union of `BrowserQuery` and `BrowserInteraction`. |
| `BrowserQuery` | `actions/` | Query action payload. |
| `BrowserInteraction` | `actions/` | Interaction action payload. |
| `McpToolCallRequest` | `mcp/` | MCP JSON-RPC tool call request. |
| `McpToolCallResponse` | `mcp/` | MCP JSON-RPC tool call response. |
| `McpToolDefinition` | `mcp/` | MCP tool schema definition. |
| `McpToolListResponse` | `mcp/` | MCP tools/list response. |
| `McpContentItem` | `mcp/` | MCP response content block. |

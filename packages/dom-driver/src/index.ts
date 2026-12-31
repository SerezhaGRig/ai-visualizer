/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Library Entry Point                        */
/*                                                                      */
/*  Framework-agnostic DOM automation driver.                            */
/*  No React dependency — pure TypeScript + DOM APIs.                    */
/* ------------------------------------------------------------------ */

// ── Execution & MCP ──────────────────────────────────────────────────
export { execute, executeQueries, executeInteractions, destroyDom } from './driver';
export { McpDomAdapter } from './mcp';
export { actionRegistry } from './core';

// ── Functions ────────────────────────────────────────────────────────
export { exploreDom, clearAiIdentifiers } from './observer';
export type { ExploreDomOptions } from './observer';
export { delay, isInsideIgnoredElement, isVisible, isInViewport } from './core';
export { formatDomForLlm } from './format';

// ── Types ────────────────────────────────────────────────────────────
export type {
  // Action Registry
  ActionDefinition,
  ActionResult,
} from './core';

export type {
  // Browser Automation
  ActionType,
  QueryActionType,
  InteractionActionType,
  BrowserAction,
  BrowserQuery,
  BrowserInteraction,
} from './actions';

export type {
  // MCP JSON-RPC Protocol
  McpToolCallRequest,
  McpToolCallResponse,
  McpToolDefinition,
  McpToolListResponse,
  McpContentItem,
} from './mcp';

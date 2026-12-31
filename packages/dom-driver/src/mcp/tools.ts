/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  MCP Tool Definitions                        */
/*                                                                      */
/*  Schema definitions for the observe_page and interact_with_page      */
/*  tools exposed via the MCP JSON-RPC protocol.                        */
/* ------------------------------------------------------------------ */

import type { McpToolDefinition } from './types';

/** Tool definition for read-only page observation. */
export const OBSERVE_PAGE_TOOL: McpToolDefinition = {
  name: 'observe_page',
  description: 'Explore the DOM to discover interactive elements and their selectors. Use this first before interacting with the page.',
  inputSchema: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['explore_dom', 'take_screenshot', 'extract_table_data', 'read_console_errors'],
        description: 'The type of observation to perform.',
      },
      selector: {
        type: 'string',
        description: 'Optional CSS selector to scope the observation.',
      },
    },
    required: ['action'],
  },
};

/** Tool definition for page interactions (requires user observation first). */
export const INTERACT_WITH_PAGE_TOOL: McpToolDefinition = {
  name: 'interact_with_page',
  description: 'Execute interactions on the page such as clicking, typing, scrolling, etc. Only use after observing the page.',
  inputSchema: {
    type: 'object',
    properties: {
      action: {
        type: 'string',
        enum: ['navigate', 'click', 'hover', 'spotlight_element', 'drag_slider', 'show_callout_bubble', 'fill', 'select', 'check', 'uncheck', 'press_key', 'scroll', 'wait', 'agent_action'],
        description: 'The type of interaction to perform.',
      },
      selector: {
        type: 'string',
        description: "The exact selector obtained from observe_page. Must begin with '[data-ai-id='.",
      },
      agent_action: {
        type: 'string',
        description: 'The registered action ID to invoke directly. Required when action is agent_action.',
      },
      url: { type: 'string', description: 'URL to navigate to. Required for navigate action.' },
      text: { type: 'string', description: 'Text to type for fill action, or text/label for show_callout_bubble and spotlight_element.' },
      value: { type: 'string', description: 'Value to set (e.g. for drag_slider or select). Required for select and drag_slider actions.' },
      key: { type: 'string', description: 'Key to press. Required for press_key action.' },
      direction: { type: 'string', enum: ['up', 'down'], description: 'Scroll direction.' },
      amount: { type: 'number', description: 'Scroll amount in pixels.' },
      scroll_to: { type: 'string', enum: ['top', 'bottom'], description: 'Scroll directly to top or bottom of the page or container.' },
      timeout_ms: { type: 'number', description: 'Wait timeout in milliseconds.' },
      reason: { type: 'string', description: 'Optional explanation of why the action is being performed, shown to the user in approval prompts.' },
    },
    required: ['action'],
  },
};

/** All MCP tool definitions for the DOM driver. */
export const DOM_TOOLS: McpToolDefinition[] = [OBSERVE_PAGE_TOOL, INTERACT_WITH_PAGE_TOOL];

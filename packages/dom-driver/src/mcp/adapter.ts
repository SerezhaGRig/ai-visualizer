/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  MCP Adapter                                 */
/*                                                                      */
/*  Translates standard MCP (JSON-RPC 2.0) tool calls into              */
/*  BrowserActions that the DOM executor can process.                   */
/* ------------------------------------------------------------------ */

import type { McpToolCallRequest, McpToolCallResponse, McpToolListResponse } from './types';
import type { BrowserAction } from '../actions/types';
import { executeQueries, executeInteractions } from '../driver/executor';
import { formatDomForLlm } from '../format/dom-formatter';
import { DOM_TOOLS } from './tools';
import type { ExploreDomOptions } from '../observer/explore';

export interface McpDomAdapterOptions {
  ignoreElementIds?: string[];
  exploreDomOptions?: ExploreDomOptions;
}

export class McpDomAdapter {
  constructor(private options: McpDomAdapterOptions = {}) {}

  /**
   * Translates incoming MCP JSON-RPC requests into BrowserActions,
   * executes them, and formats the result back to MCP responses.
   */
  async handleToolCalls(
    requests: McpToolCallRequest[],
    onVisibilityRequest?: (visible: boolean) => void,
  ): Promise<McpToolCallResponse[]> {
    const responses: McpToolCallResponse[] = [];
    const queries: { req: McpToolCallRequest; action: BrowserAction }[] = [];
    const interactions: { req: McpToolCallRequest; action: BrowserAction }[] = [];

    // 1. Categorize tools
    for (const req of requests) {
      if (req.params.name === 'observe_page') {
        const selector = (req.params.arguments?.selector as string) || undefined;
        queries.push({ req, action: { action: 'explore_dom', selector } });
      } else if (req.params.name === 'interact_with_page') {
        interactions.push({ req, action: req.params.arguments as unknown as BrowserAction });
      } else {
        responses.push({
          jsonrpc: '2.0',
          id: req.id,
          error: { code: -32601, message: `Tool not found: ${req.params.name}` }
        });
      }
    }

    // 2. Execute Queries (no UI hiding needed)
    if (queries.length > 0) {
      const qActions = queries.map(q => q.action);
      const results = await executeQueries(qActions, this.options.ignoreElementIds, this.options.exploreDomOptions);
      for (let i = 0; i < queries.length; i++) {
        const result = results[i];
        responses.push(this.formatResponse(queries[i].req, result.result));
      }
    }

    // 3. Execute Interactions (sequentially, hides UI)
    if (interactions.length > 0) {
      const iActions = interactions.map(i => i.action);
      const results = await executeInteractions(iActions, onVisibilityRequest, this.options.ignoreElementIds, this.options.exploreDomOptions);
      for (let i = 0; i < interactions.length; i++) {
        responses.push(this.formatResponse(interactions[i].req, results[i]));
      }
    }

    return responses;
  }

  /** Retrieve the list of available browser automation tools */
  getToolList(requestId: string): McpToolListResponse {
    return {
      jsonrpc: '2.0',
      id: requestId,
      result: { tools: DOM_TOOLS }
    };
  }

  private formatResponse(req: McpToolCallRequest, rawResult: unknown): McpToolCallResponse {
    let formattedText = '';
    
    if (req.params.name === 'observe_page') {
      formattedText = formatDomForLlm(rawResult as any[]);
    } else {
      formattedText = typeof rawResult === 'object' ? JSON.stringify(rawResult, null, 2) : String(rawResult);
    }

    return {
      jsonrpc: '2.0',
      id: req.id,
      result: {
        content: [{ type: 'text', text: formattedText }]
      }
    };
  }
}

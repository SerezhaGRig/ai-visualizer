/* ------------------------------------------------------------------ */
/*  McpOrchestrator                                                     */
/*                                                                      */
/*  Routes MCP tool call requests to the DOM adapter,                   */
/*  manages auto-observation after interactions, and exposes            */
/*  available browser tools for backend discovery.                      */
/* ------------------------------------------------------------------ */

import { McpDomAdapter, exploreDom, destroyDom } from '@sg-org/dom-driver';
import type {
  McpToolCallRequest,
  McpToolCallResponse,
  McpToolListResponse,
} from '@sg-org/dom-driver';
import { logger } from '../utils/logger';

export class McpOrchestrator {
  private domAdapter: McpDomAdapter;

  constructor() {
    this.domAdapter = new McpDomAdapter();
  }

  /**
   * Route MCP tool call requests to the DOM adapter for browser actions.
   */
  async handleToolCalls(
    requests: McpToolCallRequest[],
    options: {
      capabilities: string[];
      onVisibilityRequest?: (visible: boolean) => void;
    },
  ): Promise<McpToolCallResponse[]> {
    const browserRequests = requests.filter(
      (r) => r.params.name === 'observe_page' || r.params.name === 'interact_with_page',
    );
    const unsupportedRequests = requests.filter(
      (r) => r.params.name !== 'observe_page' && r.params.name !== 'interact_with_page',
    );

    let responses: McpToolCallResponse[] = [];

    if (browserRequests.length > 0) {
      if (!options.capabilities.includes('browser')) {
        logger.warn('UI', 'Received browser MCP calls while browser capability is disabled.');
        const disabledResponses: McpToolCallResponse[] = browserRequests.map((r) => ({
          jsonrpc: '2.0' as const,
          id: r.id,
          error: {
            code: -32000,
            message: 'Browser automation is disabled for this session.',
          },
        }));
        responses = responses.concat(disabledResponses);
      } else {
        logger.info('DOM', `Handling ${browserRequests.length} browser actions...`, browserRequests);
        const domResponses = await this.domAdapter.handleToolCalls(
          browserRequests,
          options.onVisibilityRequest,
        );
        responses = responses.concat(domResponses);

        // After interactions, give React time to render DOM changes then
        // perform an updated DOM observation.
        const hasInteractions = browserRequests.some(
          (r) => r.params.name === 'interact_with_page',
        );
        if (hasInteractions) {
          await new Promise((resolve) => setTimeout(resolve, 600));
          const domElements = this.exploreDom();
          logger.info(
            'DOM',
            `Auto-observed DOM after interactions: ${domElements.length} elements found`,
          );
        }
      }
    }

    if (unsupportedRequests.length > 0) {
      const errResponses: McpToolCallResponse[] = unsupportedRequests.map((r) => ({
        jsonrpc: '2.0' as const,
        id: r.id,
        error: {
          code: -32601,
          message: `Unsupported MCP tool: ${r.params.name}`,
        },
      }));
      responses = responses.concat(errResponses);
    }

    return responses;
  }

  /**
   * Return available DOM tools for backend discovery.
   */
  getToolList(requestId: string): McpToolListResponse {
    return this.domAdapter.getToolList(requestId);
  }

  /** Explore the DOM directly (used for auto-observation). */
  exploreDom(selector?: string): unknown[] {
    return exploreDom(selector, ['agent-chat-root']);
  }

  /** Clean up cursor and DOM attributes. */
  destroy(): void {
    destroyDom();
  }
}

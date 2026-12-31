/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Query Action Handlers                       */
/*                                                                      */
/*  Handles read-only actions: explore_dom, take_screenshot,            */
/*  extract_table_data, read_console_errors, and agent_action.          */
/* ------------------------------------------------------------------ */

import type { ActionResult } from '../../core/types';
import type { BrowserAction } from '../types';
import { actionRegistry } from '../../core/registry';
import { exploreDom, ExploreDomOptions } from '../../observer/explore';
import { extractTableData } from '../../observer/table';
import { readConsoleErrors } from '../../observer/console';

/**
 * Attempt to handle a query/agent action. Returns null if the action
 * is not a query type and should be handled by another handler.
 */
export async function handleQueryAction(
  action: BrowserAction,
  ignoreElementIds: string[] = ['agent-chat-root'],
  exploreDomOptions?: ExploreDomOptions
): Promise<ActionResult | null> {
  if (action.action === 'agent_action' && "agent_action" in action && action.agent_action && actionRegistry.has(action.agent_action)) {
    // Custom actions can now import `execute` from dom-driver directly if they need DOM automation.
    const result = await actionRegistry.execute(action.agent_action, action as unknown as Record<string, unknown>);
    return { action: 'agent_action', status: 'success', result };
  }

  if (action.action === 'explore_dom') {
    const result = exploreDom(action.selector, ignoreElementIds, exploreDomOptions);
    return { action: 'explore_dom', status: 'success', result };
  }

  if (action.action === 'take_screenshot') {
    return { action: 'take_screenshot', status: 'success', result: 'Screenshot captured natively.' };
  }

  if (action.action === 'extract_table_data') {
    if (!action.selector) return { action: 'extract_table_data', status: 'error', message: 'No selector provided.' };
    const result = extractTableData(action.selector);
    return { action: 'extract_table_data', status: 'success', result };
  }

  if (action.action === 'read_console_errors') {
    const result = readConsoleErrors();
    return { action: 'read_console_errors', status: 'success', result };
  }

  return null;
}

/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Executor                                    */
/*                                                                      */
/*  Dispatches BrowserActions to the appropriate handler, handles       */
/*  element resolution, and coordinates batch execution.                */
/* ------------------------------------------------------------------ */

import type { ActionResult } from '../core/types';
import type { BrowserAction, BrowserInteraction } from '../actions/types';
import { clearSpotlight, animateCursorTo, highlightElement, hideCursor, destroyCursor } from '../visual';
import { delay, isVisible } from '../core/utils';
import { handleQueryAction } from '../actions/handlers/query';
import { handleNavigate, handleScroll, handleWait } from '../actions/handlers/navigation';
import { handleElementInteraction } from '../actions/handlers/interaction';
import { handleVisualAction } from '../actions/handlers/visual';
import { clearAiIdentifiers, ExploreDomOptions } from '../observer/explore';

export async function execute(
  action: BrowserAction,
  ignoreElementIds: string[] = ['agent-chat-root'],
  exploreDomOptions?: ExploreDomOptions
): Promise<ActionResult> {
  // ── Clear spotlight (unless this IS a spotlight/callout action) ──
  if (action.action !== 'spotlight_element' && action.action !== 'show_callout_bubble') {
    clearSpotlight();
  }

  // ── Query / Agent actions (no element needed) ───────────────────
  const queryResult = await handleQueryAction(action, ignoreElementIds, exploreDomOptions);
  if (queryResult) return queryResult;

  // ── Navigation actions (no element needed) ──────────────────────
  if (action.action === 'navigate' && 'url' in action && action.url) {
    return handleNavigate(action as BrowserInteraction);
  }

  if (action.action === 'scroll') {
    return handleScroll(action as BrowserInteraction);
  }

  if (action.action === 'wait') {
    return handleWait(action as BrowserInteraction);
  }

  // ── Element-targeting actions: resolve element ──────────────────
  if (!action.selector) {
    console.warn(`[DomDriver] No selector provided for action: ${action.action}`);
    return { action: action.action, status: 'error', message: 'No selector provided.' };
  }

  let el = document.querySelector(action.selector) as HTMLElement | null;
  
  let waitTime = 0;
  while ((!el || !isVisible(el)) && waitTime < 1500) {
    await delay(100);
    waitTime += 100;
    el = document.querySelector(action.selector) as HTMLElement | null;
  }

  if (!el) {
    console.error(`[DomDriver] Element not found for selector: ${action.selector}`);
    return { action: action.action, status: 'error', message: `Element not found for selector: ${action.selector}` };
  }

  if (!isVisible(el)) {
    return { 
      action: action.action, 
      status: 'error', 
      message: `Element '${action.selector}' is visually hidden (e.g., inside a closed menu). You must click the button to open/reveal it first.` 
    };
  }

  // ── Shared visual setup: scroll, cursor, highlight ──────────────
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  await delay(400);
  await animateCursorTo(el);
  await highlightElement(el);

  // ── Visual actions (spotlight, callout, slider) ─────────────────
  const visualResult = await handleVisualAction(action as BrowserInteraction, el);
  if (visualResult) return visualResult;

  // ── Element interactions (click, hover, fill, etc.) ─────────────
  const interactionResult = await handleElementInteraction(action as BrowserInteraction, el);
  if (interactionResult) return interactionResult;

  return { action: action.action, status: 'error', message: 'Unhandled action or missing parameters.' };
}

export async function executeQueries(
  queries: BrowserAction[], 
  ignoreElementIds: string[] = ['agent-chat-root'],
  exploreDomOptions?: ExploreDomOptions
): Promise<ActionResult[]> {
  const results: ActionResult[] = [];
  for (const query of queries) {
    try {
      results.push(await execute(query, ignoreElementIds, exploreDomOptions));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      results.push({ action: query.action, status: 'error', message });
    }
  }
  return results;
}

export async function executeInteractions(
  interactions: BrowserAction[],
  onVisibilityRequest?: (visible: boolean) => void,
  ignoreElementIds: string[] = ['agent-chat-root'],
  exploreDomOptions?: ExploreDomOptions
): Promise<ActionResult[]> {
  if (onVisibilityRequest) onVisibilityRequest(false);

  const results: ActionResult[] = [];
  for (const action of interactions) {
    try {
      results.push(await execute(action, ignoreElementIds, exploreDomOptions));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      results.push({ action: action.action, status: 'error', message });
    }
  }

  await delay(2000);
  hideCursor();
  if (onVisibilityRequest) onVisibilityRequest(true);

  return results;
}

export function destroyDom(): void {
  destroyCursor();
  clearSpotlight();
  clearAiIdentifiers();
}

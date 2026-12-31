/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Navigation Action Handlers                  */
/*                                                                      */
/*  Handles navigate, scroll, and wait actions.                         */
/* ------------------------------------------------------------------ */

import type { ActionResult } from '../../core/types';
import type { BrowserInteraction } from '../types';
import { delay } from '../../core/utils';

/** Handle the navigate action — opens URL in a new tab. */
export async function handleNavigate(action: BrowserInteraction): Promise<ActionResult> {
  window.open(action.url!, '_blank');
  return { action: 'navigate', status: 'success' };
}

/** Handle the scroll action — page/container scroll with direction/amount/position support. */
export async function handleScroll(action: BrowserInteraction): Promise<ActionResult> {
  const container = action.selector
    ? (document.querySelector(action.selector) as HTMLElement | null)
    : null;

  if (container) {
    const style = window.getComputedStyle(container);
    const isScrollable = /(auto|scroll)/.test(style.overflow + style.overflowY) && container.scrollHeight > container.clientHeight;
    if (!isScrollable) {
      // If the selector is an element rather than a scrollable container, scroll it into view!
      container.scrollIntoView({ behavior: 'smooth', block: 'start' });
      await delay(400);
      return { action: 'scroll', status: 'success' };
    }
  }

  if (action.scroll_to === 'bottom') {
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
    }
    await delay(400);
    return { action: 'scroll', status: 'success' };
  }

  if (action.scroll_to === 'top') {
    if (container) {
      container.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    await delay(400);
    return { action: 'scroll', status: 'success' };
  }

  const direction = action.direction === 'up' ? -1 : 1;
  const viewportHeight = container ? container.clientHeight : window.innerHeight;
  const amount = action.amount || Math.round(viewportHeight * 0.85);

  if (container) {
    container.scrollBy({ top: direction * amount, behavior: 'smooth' });
  } else {
    window.scrollBy({ top: direction * amount, behavior: 'smooth' });
  }
  await delay(400);
  return { action: 'scroll', status: 'success' };
}

/** Handle the wait action — pauses execution for a specified duration. */
export async function handleWait(action: BrowserInteraction): Promise<ActionResult> {
  await delay(action.timeout_ms || 1000);
  return { action: 'wait', status: 'success' };
}

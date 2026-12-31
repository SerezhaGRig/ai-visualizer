/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Visual Action Handlers                      */
/*                                                                      */
/*  Handles spotlight_element, show_callout_bubble, and drag_slider     */
/*  on a resolved DOM element.                                          */
/* ------------------------------------------------------------------ */

import type { ActionResult } from '../../core/types';
import type { BrowserInteraction } from '../types';
import { clearHighlight, spotlightElement, showCalloutBubble, triggerDragSlider } from '../../visual';

/** Handle visual actions on a resolved element (spotlight, callout, slider). */
export async function handleVisualAction(
  action: BrowserInteraction,
  el: HTMLElement,
): Promise<ActionResult | null> {
  if (action.action === 'spotlight_element') {
    clearHighlight(el);
    await spotlightElement(el, action.text);
    return { action: 'spotlight_element', status: 'success' };
  }

  if (action.action === 'drag_slider' && action.value !== undefined) {
    await triggerDragSlider(action.selector!, el, action.value);
    return { action: 'drag_slider', status: 'success' };
  }

  if (action.action === 'show_callout_bubble' && action.text) {
    clearHighlight(el);
    await showCalloutBubble(el, action.text);
    return { action: 'show_callout_bubble', status: 'success' };
  }

  return null;
}

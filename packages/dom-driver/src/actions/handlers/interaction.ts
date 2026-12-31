/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Element Interaction Handlers                */
/*                                                                      */
/*  Handles click, hover, fill, select, check, uncheck, and press_key  */
/*  on a resolved DOM element.                                          */
/* ------------------------------------------------------------------ */

import type { ActionResult } from '../../core/types';
import type { BrowserInteraction } from '../types';
import { clearHighlight, clickAnimation, triggerClick, triggerHover } from '../../visual';

/** Handle click, hover, fill, select, check, uncheck, press_key on a resolved element. */
export async function handleElementInteraction(
  action: BrowserInteraction,
  el: HTMLElement,
): Promise<ActionResult | null> {
  if (action.action === 'hover') {
    await triggerHover(action.selector!, el);
    return { action: 'hover', status: 'success' };
  }

  if (action.action === 'click' || action.action === 'check' || action.action === 'uncheck') {
    await clickAnimation(el);
  }

  clearHighlight(el);

  if (action.action === 'click') {
    await triggerClick(action.selector!, el);
    return { action: 'click', status: 'success' };
  }

  if (action.action === 'fill' && action.text !== undefined) {
    if ('value' in el) {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
      setter?.call(el, action.text);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { action: 'fill', status: 'success' };
    }
  }

  if (action.action === 'select' && action.value !== undefined) {
    if ('value' in el) {
      (el as unknown as HTMLSelectElement).value = action.value;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { action: 'select', status: 'success' };
    }
  }

  if (action.action === 'check') {
    if ('checked' in el && (el as HTMLInputElement).type === 'checkbox') {
      (el as HTMLInputElement).checked = true;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { action: 'check', status: 'success' };
    }
  }

  if (action.action === 'uncheck') {
    if ('checked' in el && (el as HTMLInputElement).type === 'checkbox') {
      (el as HTMLInputElement).checked = false;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return { action: 'uncheck', status: 'success' };
    }
  }

  if (action.action === 'press_key' && action.key) {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: action.key, bubbles: true }));
    el.dispatchEvent(new KeyboardEvent('keyup', { key: action.key, bubbles: true }));
    return { action: 'press_key', status: 'success' };
  }

  return null;
}

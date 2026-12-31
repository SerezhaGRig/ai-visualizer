/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  DOM Event Simulation                        */
/*                                                                      */
/*  Dispatches synthetic pointer/mouse/keyboard events to trigger       */
/*  click, hover, and drag interactions on elements.                    */
/* ------------------------------------------------------------------ */

import { delay } from '../core/utils';

/** Dispatch a full click event sequence (pointerdown → mousedown → pointerup → mouseup → click). */
export async function triggerClick(selector: string, el: HTMLElement): Promise<void> {
  const currentEl = (document.querySelector(selector) as HTMLElement) || el;
  
  try {
    currentEl.focus();
  } catch (_e) {
    // ignore focus errors
  }

  const rect = currentEl.getBoundingClientRect();
  const clientX = rect.left + rect.width / 2;
  const clientY = rect.top + rect.height / 2;

  const eventProps = { 
    bubbles: true, 
    cancelable: true, 
    view: window, 
    clientX, 
    clientY,
    button: 0,
    buttons: 1
  };

  currentEl.dispatchEvent(new PointerEvent('pointerdown', { ...eventProps, pointerId: 1, pointerType: 'mouse' }));
  currentEl.dispatchEvent(new MouseEvent('mousedown', eventProps));
  await delay(50);
  currentEl.dispatchEvent(new PointerEvent('pointerup', { ...eventProps, pointerId: 1, pointerType: 'mouse', buttons: 0 }));
  currentEl.dispatchEvent(new MouseEvent('mouseup', { ...eventProps, buttons: 0 }));
  currentEl.dispatchEvent(new MouseEvent('click', { ...eventProps, buttons: 0 }));
  
  // Also call native click just in case
  if (typeof currentEl.click === 'function') {
    currentEl.click();
  }
}

/** Dispatch hover event sequence (pointerenter → pointerover → mouseenter → mouseover → mousemove). */
export async function triggerHover(selector: string, el: HTMLElement): Promise<void> {
  const currentEl = (document.querySelector(selector) as HTMLElement) || el;
  const rect = currentEl.getBoundingClientRect();
  const clientX = rect.left + rect.width / 2;
  const clientY = rect.top + rect.height / 2;

  const eventProps = {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX,
    clientY,
  };

  currentEl.dispatchEvent(new PointerEvent('pointerenter', { ...eventProps, pointerId: 1, pointerType: 'mouse' }));
  currentEl.dispatchEvent(new PointerEvent('pointerover', { ...eventProps, pointerId: 1, pointerType: 'mouse' }));
  currentEl.dispatchEvent(new MouseEvent('mouseenter', eventProps));
  currentEl.dispatchEvent(new MouseEvent('mouseover', eventProps));
  currentEl.dispatchEvent(new MouseEvent('mousemove', eventProps));
}

/** Simulate a slider drag by setting the input value and dispatching input/change events. */
export async function triggerDragSlider(selector: string, el: HTMLElement, value: string): Promise<void> {
  const currentEl = (document.querySelector(selector) as HTMLInputElement) || (el as HTMLInputElement);
  if (!('value' in currentEl)) {
    console.warn('Target is not a slider/input');
    return;
  }
  
  // Simulate mousedown, set value, input, mouseup, change
  const rect = currentEl.getBoundingClientRect();
  const eventProps = { bubbles: true, cancelable: true, view: window, clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 };
  
  currentEl.dispatchEvent(new MouseEvent('mousedown', eventProps));
  await delay(100);
  
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
  setter?.call(currentEl, value);
  currentEl.dispatchEvent(new Event('input', { bubbles: true }));
  
  await delay(100);
  currentEl.dispatchEvent(new MouseEvent('mouseup', eventProps));
  currentEl.dispatchEvent(new Event('change', { bubbles: true }));
}

/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Element Highlight                           */
/*                                                                      */
/*  Applies and removes a glowing outline effect on DOM elements.       */
/* ------------------------------------------------------------------ */

type DomDriverElement = HTMLElement & {
  __domdriver_outline?: string;
  __domdriver_transition?: string;
  __domdriver_boxShadow?: string;
};

/** Apply a blue outline glow to an element, saving its original styles. */
export function highlightElement(el: HTMLElement): void {
  const customEl = el as DomDriverElement;
  customEl.__domdriver_outline = customEl.style.outline;
  customEl.__domdriver_transition = customEl.style.transition;
  customEl.__domdriver_boxShadow = customEl.style.boxShadow;

  el.style.transition = 'outline 0.2s ease-in-out, box-shadow 0.2s ease-in-out';
  el.style.outline = '4px solid #3b82f6';
  el.style.boxShadow = '0 0 15px rgba(59, 130, 246, 0.5)';
}

/** Restore an element's original outline/shadow styles. */
export function clearHighlight(el: HTMLElement): void {
  const customEl = el as DomDriverElement;
  el.style.outline = customEl.__domdriver_outline || '';
  el.style.transition = customEl.__domdriver_transition || '';
  el.style.boxShadow = customEl.__domdriver_boxShadow || '';
}

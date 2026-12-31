/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Observer Types                              */
/* ------------------------------------------------------------------ */

export interface CandidateElement {
  el: HTMLElement;
  tag: string;
  role?: string;
  text: string;
  isElVisible: boolean;
  inView: boolean;
  rect: DOMRect;
  agentId?: string;
}

/**
 * Comprehensive selector covering native interactive elements,
 * modern SPA custom components with ARIA roles, focusable tabindex,
 * and custom agent identifiers.
 */
export const INTERACTIVE_SELECTOR = [
  // Native interactive form & navigation elements
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'summary',
  'details',
  'label[for]',

  // Headings & landmarks for structure
  'h1',
  'h2',
  'h3',

  // ARIA interactive roles
  '[role="button"]',
  '[role="link"]',
  '[role="checkbox"]',
  '[role="menuitem"]',
  '[role="menuitemcheckbox"]',
  '[role="menuitemradio"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="combobox"]',
  '[role="option"]',
  '[role="radio"]',
  '[role="textbox"]',
  '[role="searchbox"]',

  // Keyboard focusable elements (excluding negative tabindex)
  '[tabindex]:not([tabindex="-1"])',

  // Editable elements
  '[contenteditable="true"]',

  // Domain-specific custom agent hooks
  '[data-agent-id]',
].join(', ');

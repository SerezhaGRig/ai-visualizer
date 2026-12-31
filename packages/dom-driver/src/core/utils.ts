/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Core Utilities                              */
/* ------------------------------------------------------------------ */

/**
 * Delay execution for a given number of milliseconds.
 */
export function delay(ms: number): Promise<void> {
  return new Promise(r => setTimeout(r, ms));
}

/**
 * Check if an element is inside an ignored section of the DOM.
 */
export function isInsideIgnoredElement(el: HTMLElement, ignoreElementIds: string[]): boolean {
  if (!ignoreElementIds || ignoreElementIds.length === 0) return false;
  let node: HTMLElement | null = el;
  while (node && node !== document.body) {
    if (ignoreElementIds.includes(node.id)) return true;
    node = node.parentElement;
  }
  return false;
}

/**
 * Check if an element is visually visible considering CSS opacity, display,
 * and overflow bounding box.
 */
export function isVisible(el: HTMLElement): boolean {
  let node: HTMLElement | null = el;
  while (node && node !== document.body) {
    const style = window.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    if (style.overflow === 'hidden' || style.overflowY === 'hidden' || style.overflowX === 'hidden') {
      const rect = node.getBoundingClientRect();
      if (rect.height === 0 || rect.width === 0) return false;
    }
    node = node.parentElement;
  }
  
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  
  return true;
}

/**
 * Check if an element intersects the current visible browser viewport.
 */
export function isInViewport(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  const windowHeight = window.innerHeight || document.documentElement.clientHeight;
  const windowWidth = window.innerWidth || document.documentElement.clientWidth;

  if (rect.width === 0 || rect.height === 0) return false;

  return (
    rect.bottom > 0 &&
    rect.right > 0 &&
    rect.top < windowHeight &&
    rect.left < windowWidth
  );
}

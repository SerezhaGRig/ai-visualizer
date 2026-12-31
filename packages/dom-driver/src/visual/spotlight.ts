/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Spotlight & Callout Overlay                 */
/*                                                                      */
/*  Manages the spotlight overlay, callout bubble, and dismiss          */
/*  listeners for pointing the user's attention to elements.            */
/* ------------------------------------------------------------------ */

let activeSpotlightCleanup: (() => void) | null = null;

function setupDismissListeners(): void {
  if (activeSpotlightCleanup) {
    activeSpotlightCleanup();
    activeSpotlightCleanup = null;
  }

  const cleanupListeners: Array<() => void> = [];
  const dismiss = () => {
    clearSpotlight();
  };

  // Attach listeners after 100ms so any event currently bubbling doesn't dismiss it immediately
  const timer = setTimeout(() => {
    const handleClick = () => dismiss();
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') dismiss(); };
    const handleScrollOrResize = () => dismiss();

    window.addEventListener('click', handleClick, true);
    window.addEventListener('keydown', handleKey, true);
    window.addEventListener('scroll', handleScrollOrResize, { capture: true, passive: true });
    window.addEventListener('resize', handleScrollOrResize, { passive: true });

    cleanupListeners.push(() => {
      window.removeEventListener('click', handleClick, true);
      window.removeEventListener('keydown', handleKey, true);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    });
  }, 100);

  activeSpotlightCleanup = () => {
    clearTimeout(timer);
    cleanupListeners.forEach(fn => fn());
    cleanupListeners.length = 0;
  };
}

function createLabelElement(text: string, rect: DOMRect): HTMLDivElement {
  const label = document.createElement('div');
  label.id = 'ai-spotlight-label';
  const labelTop = rect.top > 50 ? rect.top - 44 : rect.bottom + 12;
  Object.assign(label.style, {
    position: 'fixed',
    zIndex: '999995',
    pointerEvents: 'auto',
    top: `${labelTop}px`,
    left: `${Math.max(10, rect.left)}px`,
    background: '#1e293b',
    color: '#f8fafc',
    fontSize: '13px',
    fontWeight: '500',
    padding: '7px 12px',
    borderRadius: '8px',
    boxShadow: '0 8px 20px rgba(0, 0, 0, 0.45)',
    border: '1px solid rgba(59, 130, 246, 0.6)',
    transition: 'opacity 0.25s ease-in-out',
    opacity: '0',
    maxWidth: '360px',
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    cursor: 'default',
  } as CSSStyleDeclaration);

  const textSpan = document.createElement('span');
  textSpan.style.flex = '1';
  textSpan.style.lineHeight = '1.4';
  textSpan.textContent = text;
  label.appendChild(textSpan);

  const closeBtn = document.createElement('button');
  closeBtn.setAttribute('aria-label', 'Dismiss highlight');
  closeBtn.textContent = '✕';
  Object.assign(closeBtn.style, {
    background: 'rgba(255, 255, 255, 0.1)',
    border: 'none',
    color: '#94a3b8',
    fontSize: '12px',
    fontWeight: 'bold',
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0',
    lineHeight: '1',
    transition: 'all 0.15s ease',
    flexShrink: '0',
  } as CSSStyleDeclaration);

  closeBtn.onmouseenter = () => {
    closeBtn.style.background = 'rgba(239, 68, 68, 0.25)';
    closeBtn.style.color = '#f87171';
  };
  closeBtn.onmouseleave = () => {
    closeBtn.style.background = 'rgba(255, 255, 255, 0.1)';
    closeBtn.style.color = '#94a3b8';
  };
  closeBtn.onclick = (e) => {
    e.stopPropagation();
    clearSpotlight();
  };
  label.appendChild(closeBtn);

  return label;
}

export async function showCalloutBubble(el: HTMLElement, text: string): Promise<void> {
  clearSpotlight();

  const rect = el.getBoundingClientRect();
  const label = createLabelElement(text, rect);
  document.body.appendChild(label);
  requestAnimationFrame(() => {
    label.style.opacity = '1';
  });

  setupDismissListeners();
}

export async function spotlightElement(el: HTMLElement, labelText?: string): Promise<void> {
  clearSpotlight();

  const rect = el.getBoundingClientRect();
  const pad = 6;
  const box = document.createElement('div');
  box.id = 'ai-spotlight-box';
  Object.assign(box.style, {
    position: 'fixed',
    zIndex: '999990',
    pointerEvents: 'none',
    top: `${rect.top - pad}px`,
    left: `${rect.left - pad}px`,
    width: `${rect.width + pad * 2}px`,
    height: `${rect.height + pad * 2}px`,
    borderRadius: '8px',
    border: '3px solid #3b82f6',
    boxShadow: '0 0 25px rgba(59, 130, 246, 0.8), 0 0 0 9999px rgba(0, 0, 0, 0.55)',
    transition: 'all 0.3s cubic-bezier(0.25, 1, 0.5, 1)',
    opacity: '0',
  } as CSSStyleDeclaration);

  const label = createLabelElement(labelText || 'Highlighted element', rect);
  document.body.appendChild(label);
  requestAnimationFrame(() => {
    label.style.opacity = '1';
  });

  document.body.appendChild(box);
  requestAnimationFrame(() => {
    box.style.opacity = '1';
  });

  setupDismissListeners();
}

export function clearSpotlight(): void {
  if (activeSpotlightCleanup) {
    activeSpotlightCleanup();
    activeSpotlightCleanup = null;
  }
  const box = document.getElementById('ai-spotlight-box');
  if (box) box.remove();
  const label = document.getElementById('ai-spotlight-label');
  if (label) label.remove();
}

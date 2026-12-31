/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Fake Cursor                                */
/*                                                                      */
/*  Creates, animates, and manages the AI cursor overlay element.       */
/* ------------------------------------------------------------------ */

import { delay } from '../core/utils';

let cursorStyleInjected = false;

function ensureCursorStyle(): void {
  if (cursorStyleInjected) return;
  if (document.getElementById('ai-cursor-style')) {
    cursorStyleInjected = true;
    return;
  }
  const style = document.createElement('style');
  style.id = 'ai-cursor-style';
  style.textContent = `
    @keyframes ai-cursor-pulse {
      0%   { transform: scale(1);   opacity: 0.3; }
      50%  { transform: scale(1.5); opacity: 0.6; }
      100% { transform: scale(1);   opacity: 0.3; }
    }
  `;
  document.head.appendChild(style);
  cursorStyleInjected = true;
}

/** Animate the fake cursor to the center of the given element. */
export async function animateCursorTo(el: HTMLElement): Promise<void> {
  ensureCursorStyle();
  let cursor = document.getElementById('ai-fake-cursor');
  if (!cursor) {
    cursor = document.createElement('div');
    cursor.id = 'ai-fake-cursor';
    Object.assign(cursor.style, {
      position: 'fixed', zIndex: '999999', pointerEvents: 'none',
      transition: 'transform 0.6s cubic-bezier(0.25, 1, 0.5, 1), opacity 0.3s ease-in-out',
      top: '0px', left: '0px', opacity: '0',
    } as CSSStyleDeclaration);

    const startX = window.innerWidth - 60;
    const startY = window.innerHeight - 60;
    cursor.style.transform = `translate(${startX}px, ${startY}px)`;
    cursor.innerHTML = `
      <div style="position: relative; width: 32px; height: 32px;">
        <div style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; background: #3b82f6; opacity: 0.3; border-radius: 50%; filter: blur(8px); animation: ai-cursor-pulse 2s infinite;"></div>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="#3b82f6" stroke="white" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="position: relative; z-index: 2; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.2));"><path d="M3 3l7.07 16.97 2.51-7.39 7.39-2.51L3 3z" /></svg>
      </div>
    `;
    document.body.appendChild(cursor);
    cursor.getBoundingClientRect(); // force reflow
  }

  cursor.style.opacity = '1';
  const rect = el.getBoundingClientRect();
  const targetX = rect.left + rect.width / 2 - 4;
  const targetY = rect.top + rect.height / 2 - 4;
  cursor.style.transform = `translate(${targetX}px, ${targetY}px)`;
  await delay(600);
}

/** Play a press-and-release scale animation on the cursor. */
export async function clickAnimation(el: HTMLElement): Promise<void> {
  const cursor = document.getElementById('ai-fake-cursor');
  if (!cursor) return;
  const rect = el.getBoundingClientRect();
  const tx = rect.left + rect.width / 2 - 4;
  const ty = rect.top + rect.height / 2 - 4;

  cursor.style.transform = `translate(${tx}px, ${ty}px) scale(0.8)`;
  await delay(150);
  cursor.style.transform = `translate(${tx}px, ${ty}px) scale(1)`;
  await delay(150);
}

/** Fade out the cursor without removing it from the DOM. */
export function hideCursor(): void {
  const cursor = document.getElementById('ai-fake-cursor');
  if (cursor) cursor.style.opacity = '0';
}

/** Remove the cursor element from the DOM entirely. */
export function destroyCursor(): void {
  const cursor = document.getElementById('ai-fake-cursor');
  if (cursor) cursor.remove();
}

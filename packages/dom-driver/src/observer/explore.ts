/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  DOM Explorer                                */
/*                                                                      */
/*  Scans the live DOM for interactive elements, tags them with         */
/*  data-ai-id attributes, and merges with registered actions.          */
/* ------------------------------------------------------------------ */

import { actionRegistry } from '../core/registry';
import { isInsideIgnoredElement, isVisible, isInViewport } from '../core/utils';
import type { CandidateElement } from './types';
import { INTERACTIVE_SELECTOR } from './types';

export interface ExploreDomOptions {
  prioritizeBy?: 'viewport' | 'none';
  exploreDomMaxElements?: number;
}

/**
 * Remove all data-ai-id attributes from the DOM to avoid stale selectors
 * or collisions between subsequent scans.
 */
export function clearAiIdentifiers(root: Document | Element = document): void {
  root.querySelectorAll('[data-ai-id]').forEach(el => el.removeAttribute('data-ai-id'));
}

export function exploreDom(
  selector?: string,
  ignoreElementIds: string[] = ['agent-chat-root'],
  { prioritizeBy = 'viewport', exploreDomMaxElements = 50 }: ExploreDomOptions = {}
): unknown[] {
  const rootElement = selector ? document.querySelector(selector) : document;
  if (!rootElement) {
    return [{ action: 'explore_dom', status: 'error', message: `Selector ${selector} not found.` }];
  }

  // 1. Remove previous AI identifiers globally across document to avoid stale targeting
  clearAiIdentifiers(document);

  // 2. Discover interactive elements using expanded selector
  const allElements = Array.from(
    rootElement.querySelectorAll(INTERACTIVE_SELECTOR),
  ).filter(el => !isInsideIgnoredElement(el as HTMLElement, ignoreElementIds));

  const windowHeight = window.innerHeight || document.documentElement.clientHeight;
  const candidates: CandidateElement[] = [];

  for (const rawEl of allElements) {
    const htmlEl = rawEl as HTMLInputElement;
    const isElVisible = isVisible(htmlEl);
    const inView = isElVisible && isInViewport(htmlEl);
    const rect = htmlEl.getBoundingClientRect();
    const role = htmlEl.getAttribute('role') || undefined;

    let rawText =
      htmlEl.getAttribute('aria-label') ||
      htmlEl.getAttribute('title') ||
      htmlEl.textContent?.trim() ||
      htmlEl.value ||
      htmlEl.getAttribute('placeholder') ||
      htmlEl.getAttribute('name') ||
      '';

    // Fallback for image-based elements without text
    if (!rawText) {
      const imgEl = htmlEl.tagName.toLowerCase() === 'img' ? htmlEl : htmlEl.querySelector('img');
      if (imgEl) {
        const alt = imgEl.getAttribute('alt');
        if (alt) {
          rawText = alt;
        } else {
          const src = imgEl.getAttribute('src');
          if (src) {
            const filename = src.split('/').pop()?.split(/[?#]/)[0] || '';
            const basename = filename.includes('.') ? filename.substring(0, filename.lastIndexOf('.')) : filename;
            if (basename) rawText = `Image: ${basename}`;
          }
        }
      }
    }

    // Fallback for SVG or icon elements without text
    if (!rawText) {
      const iconEl = htmlEl.querySelector('svg, i') || (['svg', 'i'].includes(htmlEl.tagName.toLowerCase()) ? htmlEl : null);
      if (iconEl) {
        const titleEl = iconEl.querySelector('title');
        if (titleEl && titleEl.textContent) {
          rawText = `Icon: ${titleEl.textContent.trim()}`;
        } else {
          const dataIcon = iconEl.getAttribute('data-icon');
          if (dataIcon) {
            rawText = `Icon: ${dataIcon}`;
          } else {
            const classes = Array.from(iconEl.classList);
            const iconClass = classes.find(c => c.startsWith('lucide-') || c.startsWith('fa-') || c.includes('icon-'));
            if (iconClass) {
              const name = iconClass.replace(/lucide-|fa-solid-|fa-regular-|fa-light-|fa-|icon-/i, '');
              if (name) rawText = `Icon: ${name.replace(/-/g, ' ')}`;
            }
          }
        }
      }
    }


    // Enhance generic or icon-only buttons with parent context
    if (rawText.length <= 2 || rawText.toLowerCase() === 'close') {
      const parent = htmlEl.parentElement;
      if (parent) {
        const parentText = (parent.textContent || '').replace(/\s+/g, ' ').trim();
        if (parentText && parentText !== rawText && parentText.length < 40) {
          rawText = `${rawText ? rawText + ' ' : ''}(Context: ${parentText})`;
        }
      }
    }

    if (!rawText && !htmlEl.getAttribute('data-agent-id')) {
      continue;
    }

    candidates.push({
      el: htmlEl,
      tag: htmlEl.tagName.toLowerCase(),
      role,
      text: rawText.substring(0, 100),
      isElVisible,
      inView,
      rect,
      agentId: htmlEl.getAttribute('data-agent-id') || undefined,
    });
  }


  // 3. Viewport Prioritization Sort:
  //    1) Elements currently in the visible viewport (top-to-bottom, left-to-right)
  //    2) Elements below the viewport (what scrolling down will reveal first)
  //    3) Elements above the viewport (scrolled past)
  //    4) Visually hidden elements (e.g. closed dropdowns / hidden modals)
  candidates.sort((a, b) => {
    // Hidden elements always go to the bottom
    if (a.isElVisible && !b.isElVisible) return -1;
    if (!a.isElVisible && b.isElVisible) return 1;
    if (!a.isElVisible && !b.isElVisible) return 0;

    // Viewport priority
    if (a.inView && !b.inView) return -1;
    if (!a.inView && b.inView) return 1;

    if (a.inView && b.inView) {
      if (Math.abs(a.rect.top - b.rect.top) > 8) {
        return a.rect.top - b.rect.top;
      }
      return a.rect.left - b.rect.left;
    }

    // Both outside viewport: below viewport is prioritized over above
    const aBelow = a.rect.top >= windowHeight;
    const bBelow = b.rect.top >= windowHeight;

    if (aBelow && !bBelow) return -1;
    if (!aBelow && bBelow) return 1;

    if (aBelow && bBelow) {
      return a.rect.top - b.rect.top; // Closest to bottom fold first
    }

    return b.rect.bottom - a.rect.bottom; // Closest to top fold first
  });

  // 4. Select prioritized elements and tag them
  const topElements = prioritizeBy === 'viewport' && exploreDomMaxElements > 0 
    ? candidates.slice(0, exploreDomMaxElements) 
    : candidates;

  const interactiveEls = topElements.map((candidate, index) => {
    const aiId = `ai-${index}`;
    candidate.el.setAttribute('data-ai-id', aiId);

    const finalText = candidate.text + (candidate.isElVisible ? '' : ' (visually hidden)');

    return {
      tag: candidate.tag,
      ...(candidate.role ? { role: candidate.role } : {}),
      text: finalText,
      selector: `[data-ai-id="${aiId}"]`,
      ...(candidate.agentId ? { agent_id: candidate.agentId } : {}),
    };
  });

  // 5. Append registered high-level actions
  const registeredActions = actionRegistry.getAll().map(a => ({
    tag: 'action',
    text: a.description,
    agent_action: a.id,
    category: a.category,
    parameters: a.parameters,
  }));

  return [...interactiveEls, ...registeredActions];
}

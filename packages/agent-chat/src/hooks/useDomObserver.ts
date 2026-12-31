import { useEffect } from 'react';

interface UseDomObserverOptions {
  enabled?: boolean;
  onObserve: (elements: unknown[]) => void;
  chatRootId?: string;
  debounceMs?: number;
}

/**
 * Automatically observes DOM changes and reports interactive elements.
 * Extracted from AgentChat for modularity.
 */
export function useDomObserver({
  enabled,
  onObserve,
  chatRootId = 'agent-chat-root',
  debounceMs = 1000,
}: UseDomObserverOptions) {
  useEffect(() => {
    if (!enabled) return;
    let timeoutId: ReturnType<typeof setTimeout>;

    const observer = new MutationObserver((mutations) => {
      // Ignore self-mutations (mutations happening inside the chat widget)
      const isSelfMutation = mutations.every((m) => {
        let node = m.target as HTMLElement;
        while (node && node !== document.body) {
          if (node.id === chatRootId) return true;
          node = node.parentElement as HTMLElement;
        }
        return false;
      });
      if (isSelfMutation) return;

      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        const interactiveEls = Array.from(document.querySelectorAll('button, a, input, h1, h2, h3'))
          .filter((el) => {
            let node = el as HTMLElement;
            while (node && node !== document.body) {
              if (node.id === chatRootId) return false;
              node = node.parentElement as HTMLElement;
            }
            return true;
          })
          .map((el) => {
            const text = el.textContent?.trim() || (el as HTMLInputElement).value || '';
            return {
              tag: el.tagName.toLowerCase(),
              text: text.substring(0, 100),
              id: el.id || undefined,
            };
          })
          .filter((el) => el.text || el.id)
          .slice(0, 50);

        onObserve(interactiveEls);
      }, debounceMs);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
      attributeFilter: ['class', 'style', 'value', 'checked'],
    });

    return () => {
      observer.disconnect();
      clearTimeout(timeoutId);
    };
  }, [enabled, onObserve, chatRootId, debounceMs]);
}

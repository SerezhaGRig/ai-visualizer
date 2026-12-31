/* ------------------------------------------------------------------ */
/*  useAgentActions  ·  Register / unregister actions on mount          */
/*                                                                      */
/*  Use from any React component to expose actions to the AI agent.     */
/*  Actions are automatically cleaned up when the component unmounts.   */
/* ------------------------------------------------------------------ */

import { useEffect, useRef } from 'react';
import type { ActionDefinition } from '../types';
import { actionRegistry } from '@sg-org/dom-driver';

/**
 * Register a list of {@link ActionDefinition}s with the global
 * {@link actionRegistry}.  Registrations are cleaned up automatically
 * when the consuming component unmounts.
 *
 * @example
 * ```tsx
 * useAgentActions([
 *   {
 *     id: 'toggle-theme',
 *     description: 'Toggle dark / light theme',
 *     handler: () => document.documentElement.classList.toggle('dark'),
 *   },
 * ]);
 * ```
 */
export function useAgentActions(actions: ActionDefinition[]): void {
  // Keep a stable reference to the action ids we registered so we can
  // reliably clean them up even if the caller changes the array identity.
  const registeredIdsRef = useRef<string[]>([]);

  useEffect(() => {
    // Unregister any previously registered ids from this hook instance
    if (registeredIdsRef.current.length > 0) {
      actionRegistry.unregisterAll(registeredIdsRef.current);
    }

    // Register the new set
    const ids = actions.map((a) => a.id);
    actionRegistry.registerAll(actions);
    registeredIdsRef.current = ids;

    return () => {
      actionRegistry.unregisterAll(ids);
      registeredIdsRef.current = [];
    };
  }, [actions]);
}

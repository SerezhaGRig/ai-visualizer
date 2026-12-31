/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Action Registry                             */
/*                                                                      */
/*  Global registry for host apps to register custom functions that     */
/*  can be invoked by the LLM as 'agent_action' browser actions.        */
/* ------------------------------------------------------------------ */

import type { ActionDefinition } from './types';

class ActionRegistry {
  private actions = new Map<string, ActionDefinition>();

  register(action: ActionDefinition): void {
    if (this.actions.has(action.id)) {
      console.warn(`[ActionRegistry] Overwriting action: ${action.id}`);
    }
    this.actions.set(action.id, action);
  }

  registerAll(actions: ActionDefinition[]): void {
    actions.forEach(a => this.register(a));
  }

  get(id: string): ActionDefinition | undefined {
    return this.actions.get(id);
  }

  unregister(id: string): void {
    this.actions.delete(id);
  }

  unregisterAll(ids: string[]): void {
    ids.forEach(id => this.unregister(id));
  }

  has(id: string): boolean {
    return this.actions.has(id);
  }

  getAll(): ActionDefinition[] {
    return Array.from(this.actions.values());
  }

  clear(): void {
    this.actions.clear();
  }

  /**
   * Execute a registered action by id.
   */
  async execute(id: string, params: Record<string, unknown>): Promise<unknown> {
    const action = this.actions.get(id);
    if (!action) {
      throw new Error(`Action not found: ${id}`);
    }
    try {
      return await action.handler(params);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      throw new Error(`Action '${id}' failed: ${msg}`);
    }
  }
}

export const actionRegistry = new ActionRegistry();

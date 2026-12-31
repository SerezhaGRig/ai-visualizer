/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Core Types                                  */
/* ------------------------------------------------------------------ */

/** Definition for a registered action that the AI agent can invoke */
export interface ActionDefinition {
  /** Unique identifier, e.g. "filter-office", "toggle-theme" */
  id: string;
  /** Human-readable description — the LLM sees this via explore_dom */
  description: string;
  /** Optional grouping hint, e.g. "filters", "navigation", "theme" */
  category?: string;
  /** Parameter schema hint for the LLM, e.g. { category: "string" } */
  parameters?: Record<string, string>;
  /** Optional CSS selector for visual feedback (cursor animation) */
  selector?: string;
  /** The handler that runs when the action is triggered */
  handler: (params?: Record<string, unknown>, context?: unknown) => Promise<void> | void;
}

export interface ActionResult {
  action: string;
  status: "success" | "error";
  message?: string;
  result?: unknown;
}

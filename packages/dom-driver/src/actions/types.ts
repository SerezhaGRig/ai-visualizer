/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  Browser Action Types                       */
/* ------------------------------------------------------------------ */

export type QueryActionType =
  | "explore_dom"
  | "take_screenshot"
  | "extract_table_data"
  | "read_console_errors";

export type InteractionActionType =
  | "navigate"
  | "click"
  | "hover"
  | "spotlight_element"
  | "drag_slider"
  | "show_callout_bubble"
  | "fill"
  | "select"
  | "check"
  | "uncheck"
  | "press_key"
  | "scroll"
  | "wait"
  | "agent_action";

export type ActionType = QueryActionType | InteractionActionType;

export interface BrowserQuery {
  action: QueryActionType;
  selector?: string;
}

export interface BrowserInteraction {
  action: InteractionActionType;
  /** CSS selector for targeting a DOM element */
  selector?: string;
  /** Registry action ID — dispatches directly to a registered handler */
  agent_action?: string;
  url?: string;
  text?: string;
  value?: string;
  key?: string;
  wait_until?: "load" | "domcontentloaded" | "networkidle0";
  wait_for_navigation?: boolean;
  clear_first?: boolean;
  direction?: "up" | "down";
  amount?: number;
  scroll_to?: "top" | "bottom";
  timeout_ms?: number;
  reason?: string;
}

export type BrowserAction = BrowserQuery | BrowserInteraction;

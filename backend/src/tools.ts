import { tool } from "@langchain/core/tools";
import { z } from "zod";

const BrowserActionSchema = z.object({
  action: z.enum(["navigate", "click", "fill", "select", "check", "uncheck", "press_key", "scroll", "wait", "explore_dom", "take_screenshot"]),
  selector: z.string().optional(),
  url: z.string().optional(),
  text: z.string().optional(),
  value: z.string().optional(),
  key: z.string().optional(),
  wait_until: z.enum(["load", "domcontentloaded", "networkidle0"]).optional(),
  wait_for_navigation: z.boolean().optional(),
  clear_first: z.boolean().optional(),
  direction: z.enum(["up", "down"]).optional(),
  amount: z.number().optional(),
  timeout_ms: z.number().optional(),
});

export const stageBrowserActionsTool = tool(
  async ({ actions }) => {
    // This is primarily for the LLM to output a structure.
    // The actual state update happens in the LangGraph node or via the tool node.
    return `Staged ${actions.length} browser actions for execution.`;
  },
  {
    name: "stage_browser_actions",
    description: "Use this tool to stage a list of browser actions. IMPORTANT: If you do not know the current state of the page (e.g. what buttons or inputs are available), you MUST first use the 'explore_dom' or 'take_screenshot' actions to observe the page BEFORE attempting to 'click' or 'fill'.",
    schema: z.object({
      actions: z.array(BrowserActionSchema).describe("List of browser automation actions to stage."),
    }),
  }
);

export const directChatReplyTool = tool(
  async ({ message }) => {
    return `Message sent: ${message}`;
  },
  {
    name: "direct_chat_reply",
    description: "Use this tool to send a standard conversational reply back to the user when no browser actions are needed.",
    schema: z.object({
      message: z.string().describe("The text message to send to the user."),
    }),
  }
);

export const tools = [stageBrowserActionsTool, directChatReplyTool];

import { AIMessage, BaseMessage, SystemMessage } from "@langchain/core/messages";
import { StateGraph, MemorySaver, StateGraphArgs, Annotation, messagesStateReducer } from "@langchain/langgraph";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { tools } from "./tools.js";
import { BrowserAction } from "./types.js";

// Define the state for the graph
export const GraphState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer,
    default: () => [],
  }),
  pending_browser_actions: Annotation<BrowserAction[]>({
    reducer: (state, update) => update, // overwrite
    default: () => [],
  }),
  requires_human_approval: Annotation<boolean>({
    reducer: (state, update) => update,
    default: () => false,
  }),
  final_response: Annotation<string | null>({
    reducer: (state, update) => update,
    default: () => null,
  }),
  latest_dom_state: Annotation<string | null>({
    reducer: (state, update) => update,
    default: () => null,
  })
});

export const latestDomStates: Record<string, string> = {};

// Initialize Gemini
const llm = new ChatGoogleGenerativeAI({
  modelName: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
  temperature: 0,
});

const llmWithTools = llm.bindTools(tools);

const SYSTEM_PROMPT = `You are a helpful autonomous browser automation assistant. 
Your goal is to help the user navigate the current web page.
CRITICAL RULES:
1. ALWAYS use the 'stage_browser_actions' tool if you need to interact with the page.
2. If you do not know the exact CSS selector or layout of the page, first use the 'explore_dom' action to look at the page. You can provide a 'selector' parameter to narrow the search area.
3. WHEN YOU RECEIVE the results of 'explore_dom', you will see a 'selector' field for each element. You MUST use this exact selector when calling actions like 'click' or 'fill'. Do NOT guess CSS selectors.
4. VERIFY YOUR ACTIONS: When you receive the result of a browser action (e.g., a click succeeded), you MUST look at the CURRENT DOM STATE to verify if the action actually achieved the user's goal. If the state did not change as expected, try another approach.
5. TASK COMPLETION: If you have successfully verified that the user's goal is complete, you MUST reply directly to the user with a short message confirming exactly what you verified (e.g., "I've clicked the Office filter and verified that it is now active."). Do NOT output an empty string when finishing a task.`;

async function callModel(state: typeof GraphState.State, config?: any) {
  const conversation_id = config?.configurable?.thread_id;
  const currentDom = (conversation_id && latestDomStates[conversation_id]) ? latestDomStates[conversation_id] : state.latest_dom_state;

  let prompt = SYSTEM_PROMPT;
  if (currentDom) {
    prompt += `\n\nCURRENT DOM STATE (automatically updated):\n${currentDom}`;
  }

  let messagesWithSystem = [
    new SystemMessage(prompt),
    ...state.messages
  ];
  
  let response = await llmWithTools.invoke(messagesWithSystem);
  
  let retries = 0;
  while (retries < 2 && (!response.tool_calls || response.tool_calls.length === 0) && (!response.content || (response.content as string).trim() === "")) {
    console.log(`[callModel] Empty response received. Retrying... (${retries + 1}/2)`);
    messagesWithSystem.push(new SystemMessage("Your previous response was completely empty. You must either output a text message to the user, or call the 'stage_browser_actions' tool. Do not output blank text."));
    response = await llmWithTools.invoke(messagesWithSystem);
    retries++;
  }
  
  console.log(`[callModel] LLM Response Content:`, response.content);
  console.log(`[callModel] LLM Response Tool Calls:`, response.tool_calls);
  
  // Check if it called any tools
  let pendingActions: BrowserAction[] = [];
  let requiresApproval = false;
  let finalResponse = null;

  if (response.tool_calls && response.tool_calls.length > 0) {
    for (const toolCall of response.tool_calls) {
      if (toolCall.name === "stage_browser_actions") {
        pendingActions = toolCall.args.actions;
        requiresApproval = true;
      }
    }
  } else {
    // Standard response if no tools called
    finalResponse = response.content as string;
  }

  console.log(`[callModel] finalResponse mapped to:`, finalResponse);

  return {
    messages: [response],
    pending_browser_actions: pendingActions,
    requires_human_approval: requiresApproval,
    final_response: finalResponse
  };
}

// Node 2: Action Router Logic
function shouldRequireApproval(state: typeof GraphState.State) {
  if (state.requires_human_approval) {
    return "human_approval";
  }
  return "__end__";
}

// Node 3: Human Approval
// This node is where we can pause. We don't actually need to do much here 
// besides returning the state, because LangGraph will interrupt before it runs.
async function humanApproval(state: typeof GraphState.State) {
  // Once resumed, we clear the approval flag
  return {
    requires_human_approval: false
  };
}

// Build the graph
const builder = new StateGraph(GraphState)
  .addNode("agent", callModel)
  .addNode("human_approval", humanApproval)
  .addEdge("__start__", "agent")
  .addConditionalEdges("agent", shouldRequireApproval, {
    human_approval: "human_approval",
    __end__: "__end__"
  })
  .addEdge("human_approval", "agent");

// Checkpointer for memory
export const checkpointer = new MemorySaver();

export const app = builder.compile({
  checkpointer,
  interruptBefore: ["human_approval"] // Pauses execution before entering human_approval node
});

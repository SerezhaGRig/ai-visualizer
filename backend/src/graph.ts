import { AIMessage, BaseMessage } from "@langchain/core/messages";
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
  })
});

// Initialize Gemini
const llm = new ChatGoogleGenerativeAI({
  modelName: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  apiKey: process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY,
  temperature: 0,
});

const llmWithTools = llm.bindTools(tools);

// Node 1: Agent
async function callModel(state: typeof GraphState.State) {
  const response = await llmWithTools.invoke(state.messages);
  
  // Check if it called any tools
  let pendingActions: BrowserAction[] = [];
  let requiresApproval = false;
  let finalResponse = null;

  if (response.tool_calls && response.tool_calls.length > 0) {
    for (const toolCall of response.tool_calls) {
      if (toolCall.name === "stage_browser_actions") {
        pendingActions = toolCall.args.actions;
        requiresApproval = true;
      } else if (toolCall.name === "direct_chat_reply") {
        finalResponse = toolCall.args.message;
      }
    }
  } else {
    // Standard response if no tools called
    finalResponse = response.content as string;
  }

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
  .addEdge("human_approval", "__end__");

// Checkpointer for memory
export const checkpointer = new MemorySaver();

export const app = builder.compile({
  checkpointer,
  interruptBefore: ["human_approval"] // Pauses execution before entering human_approval node
});

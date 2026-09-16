import { WebSocket, WebSocketServer } from "ws";
import { v4 as uuidv4 } from "uuid";
import { HumanMessage, AIMessage, ToolMessage } from "@langchain/core/messages";
import { app, checkpointer } from "./graph.js";
import { ClientEvent, ServerEvent, ChatMessage, ConfirmationCardComponent } from "./types.js";

// Keep a minimal in-memory store for chat messages per conversation
export const messageStore: Record<string, ChatMessage[]> = {};

export function setupWebSocket(wss: WebSocketServer) {
  wss.on("connection", (ws: WebSocket) => {
    ws.on("message", async (data: Buffer) => {
      try {
        const event = JSON.parse(data.toString()) as ClientEvent;

        if (event.type === "conversation.join") {
          const { conversation_id } = event.payload;
          if (!messageStore[conversation_id]) {
            messageStore[conversation_id] = [];
          }
          // Optionally emit history
        } else if (event.type === "chat.send") {
          await handleChatSend(ws, event.payload);
        } else if (event.type === "interaction.submit") {
          await handleInteractionSubmit(ws, event.payload);
        } else if (event.type === "action.result") {
          await handleActionResult(ws, event.payload);
        }
      } catch (err) {
        console.error("WS message handling error:", err);
      }
    });
  });
}

async function handleChatSend(ws: WebSocket, payload: { conversation_id: string; text: string }) {
  const { conversation_id, text } = payload;
  const config = { configurable: { thread_id: conversation_id } };

  // Add user message to store and notify client
  const userMsgId = uuidv4();
  const userMsg: ChatMessage = {
    id: userMsgId,
    role: "user",
    content: text,
    created_at: new Date().toISOString(),
  };
  
  if (!messageStore[conversation_id]) messageStore[conversation_id] = [];
  messageStore[conversation_id].push(userMsg);
  
  // Notice: We do NOT send the user message back to the client via "message.created"
  // because useChatSession.ts does an optimistic update with a local ID.
  // Echoing it back would cause the user message to appear twice.

  ws.send(JSON.stringify({
    type: "agent.status",
    payload: { status: "typing" }
  } as ServerEvent));

  const input = { messages: [new HumanMessage(text)] };

  // Stream LangGraph execution
  const stream = await app.stream(input, { ...config, streamMode: "values" });
  
  let currentState;
  for await (const state of stream) {
    currentState = state;
  }

  // After stream finishes or interrupts, check the state
  const stateSnapshot = await app.getState(config);
  const nextNodes = stateSnapshot.next;

  if (nextNodes && nextNodes.includes("human_approval")) {
    // Graph paused for human approval or execution
    const pendingActions = currentState.pending_browser_actions || [];
    const aiMsgId = uuidv4();
    
    // Check if all actions are read-only (observations)
    const isReadOnly = pendingActions.every((a: any) => 
      a.action === "explore_dom" || a.action === "take_screenshot"
    );

    if (isReadOnly) {
      // Auto-execute without UI card
      const aiMsg: ChatMessage = {
        id: aiMsgId,
        role: "assistant",
        content: "Observing the page...",
        created_at: new Date().toISOString(),
        browser_actions: pendingActions
      };
      
      messageStore[conversation_id].push(aiMsg);
      
      ws.send(JSON.stringify({
        type: "message.created",
        payload: aiMsg
      } as ServerEvent));

      ws.send(JSON.stringify({
        type: "agent.status",
        payload: { status: "running_browser" }
      } as ServerEvent));

      // Clear approval requirement so graph can resume when results arrive
      await app.updateState(config, { requires_human_approval: false });

    } else {
      // Requires explicit human approval
      const card: ConfirmationCardComponent = {
        type: "confirmation_card",
        id: "confirm-card-1",
        title: "Approve Browser Actions?",
        description: `The agent wants to execute ${pendingActions.length} actions in your browser.`,
        status: "pending",
        actions: {
          confirm: { label: "Approve", action_id: "approve_actions" },
          cancel: { label: "Cancel", action_id: "cancel_actions" },
        }
      };

      const aiMsg: ChatMessage = {
        id: aiMsgId,
        role: "assistant",
        content: "I need your approval to execute some actions in the browser.",
        created_at: new Date().toISOString(),
        interactive_components: [card]
      };
      
      messageStore[conversation_id].push(aiMsg);
      
      ws.send(JSON.stringify({
        type: "message.created",
        payload: aiMsg
      } as ServerEvent));
    }

  } else {
    // Normal response
    const finalResponse = currentState.final_response;
    if (finalResponse) {
      const aiMsg: ChatMessage = {
        id: uuidv4(),
        role: "assistant",
        content: finalResponse,
        created_at: new Date().toISOString(),
      };
      messageStore[conversation_id].push(aiMsg);
      ws.send(JSON.stringify({
        type: "message.created",
        payload: aiMsg
      } as ServerEvent));
    }
  }

  ws.send(JSON.stringify({
    type: "agent.status",
    payload: { status: "idle" }
  } as ServerEvent));
}

async function handleInteractionSubmit(
  ws: WebSocket,
  payload: { conversation_id: string; message_id: string; component_id: string; action_id: string }
) {
  const { conversation_id, message_id, component_id, action_id } = payload;
  const config = { configurable: { thread_id: conversation_id } };
  
  // Find the message
  const msgIndex = messageStore[conversation_id].findIndex(m => m.id === message_id);
  const aiMsg = messageStore[conversation_id][msgIndex];

  if (!aiMsg) return;

  if (action_id === "approve_actions") {
    // Update frontend to disable button card
    const updatedCard: ConfirmationCardComponent = {
      type: "confirmation_card",
      id: component_id,
      title: "Approve Browser Actions?",
      status: "confirmed",
      actions: {
        confirm: { label: "Approved", action_id: "approve_actions" },
        cancel: { label: "Cancel", action_id: "cancel_actions" },
      }
    };
    
    // Retrieve pending actions from graph state
    const stateSnapshot = await app.getState(config);
    const pendingActions = stateSnapshot.values.pending_browser_actions || [];

    const updatedMsg: ChatMessage = {
      ...aiMsg,
      interactive_components: [updatedCard],
      browser_actions: pendingActions // Inject approved actions
    };
    
    messageStore[conversation_id][msgIndex] = updatedMsg;

    ws.send(JSON.stringify({
      type: "message.updated",
      payload: { id: message_id, interactive_components: [updatedCard], browser_actions: pendingActions }
    } as ServerEvent));

    ws.send(JSON.stringify({
      type: "agent.status",
      payload: { status: "running_browser" }
    } as ServerEvent));

    // Clear human approval requirement
    await app.updateState(config, { requires_human_approval: false });

    // Note: We DO NOT resume graph execution here!
    // We wait for the frontend to execute the actions via MCP and send back "action.result".

  } else if (action_id === "cancel_actions") {
    // Update frontend
    const updatedCard: ConfirmationCardComponent = {
      type: "confirmation_card",
      id: component_id,
      title: "Approve Browser Actions?",
      status: "cancelled",
      actions: {
        confirm: { label: "Approve", action_id: "approve_actions" },
        cancel: { label: "Cancelled", action_id: "cancel_actions" },
      }
    };
    
    const updatedMsg: ChatMessage = {
      ...aiMsg,
      interactive_components: [updatedCard]
    };
    
    messageStore[conversation_id][msgIndex] = updatedMsg;

    ws.send(JSON.stringify({
      type: "message.updated",
      payload: { id: message_id, interactive_components: [updatedCard] }
    } as ServerEvent));

    // Resume graph, maybe clearing pending actions or letting it end
    await app.updateState(config, { requires_human_approval: false, pending_browser_actions: [] });
    await app.stream(null, { ...config, streamMode: "values" });
  }
}

async function handleActionResult(
  ws: WebSocket,
  payload: { conversation_id: string; message_id: string; results: any }
) {
  const { conversation_id, results } = payload;
  const config = { configurable: { thread_id: conversation_id } };

  // Fetch current state to get the tool_call_id
  const stateSnapshot = await app.getState(config);
  const messages = stateSnapshot.values.messages || [];
  const lastMsg = messages[messages.length - 1];

  let toolCallId = "unknown";
  if (lastMsg && lastMsg.tool_calls && lastMsg.tool_calls.length > 0) {
    // Find the stage_browser_actions tool call
    const call = lastMsg.tool_calls.find((tc: any) => tc.name === "stage_browser_actions");
    if (call) toolCallId = call.id;
  }

  // Create ToolMessage with the results from the frontend
  const toolMsg = new ToolMessage({
    content: JSON.stringify(results),
    tool_call_id: toolCallId,
    name: "stage_browser_actions",
  });

  // Inject into state and clear pending actions
  await app.updateState(config, { messages: [toolMsg], pending_browser_actions: [] });

  ws.send(JSON.stringify({
    type: "agent.status",
    payload: { status: "typing" }
  } as ServerEvent));

  // Resume graph execution so the agent can analyze the tool result
  const stream = await app.stream(null, { ...config, streamMode: "values" });

  let currentState;
  for await (const state of stream) {
    currentState = state;
  }

  const newStateSnapshot = await app.getState(config);
  const finalResponse = currentState?.final_response;
  
  if (finalResponse) {
    const aiMsg: ChatMessage = {
      id: uuidv4(),
      role: "assistant",
      content: finalResponse,
      created_at: new Date().toISOString(),
    };
    messageStore[conversation_id].push(aiMsg);
    ws.send(JSON.stringify({
      type: "message.created",
      payload: aiMsg
    } as ServerEvent));
  }

  ws.send(JSON.stringify({
    type: "agent.status",
    payload: { status: "idle" }
  } as ServerEvent));
}

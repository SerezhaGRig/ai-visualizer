# AI Visualizer (with MCP Browser Automation)

This project features a real-time, multi-agent AI backend using LangGraph, connected to a React frontend. The AI agent can perform native browser automation on your machine using the **Model Context Protocol (MCP)** via a Chrome extension.

The architecture is **Frontend-Proxied**:
1. You chat with the AI in the frontend UI.
2. The AI (running on the backend) decides to perform a browser action and sends the request to the frontend.
3. The frontend passes the action to a local MCP Chrome extension.
4. The extension executes the action natively in your active tab.
5. The extension returns the result to the frontend, which relays it back to the AI backend.

---

## 🛠️ Prerequisites

1. **Node.js** (v18 or higher)
2. **Google Chrome** browser
3. A **Gemini API Key** (for the LangGraph AI backend)

---

## 🚀 Step 1: Install an MCP Chrome Extension

Because the agent interacts natively with your browser, you need to install a Chrome extension that acts as an MCP Server. You can either install one directly from the Chrome Web Store or load an open-source one manually.

**Option A: Install from Chrome Web Store (Recommended)**
Install the [Browser MCP Extension](https://chromewebstore.google.com/detail/browser-mcp-automate-your/bjfgambnhccakkhmkepdoekmckoijdlc) directly. No Developer Mode required!

**Option B: Load an Open-Source Extension**
1. Download or clone an open-source extension (e.g., [hangwin/mcp-chrome](https://github.com/hangwin/mcp-chrome)).
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable **Developer mode** (toggle in the top right).
4. Click **Load unpacked** and select the extension's build folder.
5. Ensure the extension is running and exposes a local Server-Sent Events (SSE) or WebSocket port (check the extension's documentation for the exact URL, e.g., `http://localhost:3000/mcp`).

---

## ⚙️ Step 2: Setup and Run the Backend

The backend is built with Express, WebSockets, and LangGraph.js.

1. Open a new terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a `.env` file in the `backend/` directory and add your Gemini API Key:
   ```env
   GEMINI_API_KEY=your_actual_api_key_here
   ```
4. Start the backend development server:
   ```bash
   npm run dev
   ```
   *The backend WebSocket server will start (usually on `ws://localhost:8080`).*

---

## 💻 Step 3: Setup and Run the Frontend

The frontend contains the React UI and the `AgentChat` component that bridges the backend AI with your local Chrome extension.

1. Open a second terminal and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies (this will also link the `agent-chat` package):
   ```bash
   npm install
   ```
   *(Note: You may also need to run `npm install` inside `packages/agent-chat` if using a monorepo structure without hoisted dependencies).*
3. Update the `AgentChat` implementation in your frontend (e.g. `App.tsx`) to point to your Chrome extension's MCP port:
   ```typescript
   import { SSEClientTransport } from "@modelcontextprotocol/sdk/client/sse.js";
   
   // Inside your onBrowserActionsReceived callback:
   const transport = new SSEClientTransport(new URL("http://localhost:XXXX/mcp")); // Replace with your extension's port!
   ```
4. Start the frontend development server:
   ```bash
   npm run dev
   ```

---

## 🎮 Step 4: Make It Work!

1. Open your browser and go to the frontend URL (typically `http://localhost:5173`).
2. Type a command in the Agent Chat window (e.g., *"Click on the first product in the list"* or *"Extract the text from the current page"*).
3. The AI will think and stage browser actions.
4. An interactive card will appear in the chat asking you to **Approve** the browser actions.
5. Click **Approve**. 
6. Watch your browser magically execute the action natively, and the AI will reply with a summary of what it saw!

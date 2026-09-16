import "dotenv/config";
import express from "express";
import { WebSocketServer } from "ws";
import { createServer } from "http";
import cors from "cors";
import { setupWebSocket, messageStore } from "./websocket.js";


const app = express();
const port = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

// REST API
app.get("/api/conversations/:id/messages", (req, res) => {
  const { id } = req.params;
  const messages = messageStore[id] || [];
  res.json(messages);
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Create HTTP server to attach WS
const server = createServer(app);
const wss = new WebSocketServer({ server });

// Setup WebSockets
setupWebSocket(wss);

server.listen(port, () => {
  console.log(`Backend server running at http://localhost:${port}`);
  console.log(`WebSocket server listening on ws://localhost:${port}`);
});

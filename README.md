# AI Visualizer — Human-in-the-Loop AI Browser Agent Platform

A full-stack, model-agnostic **Human-in-the-Loop (HITL) AI Browser Agent** platform featuring:
- **Python + FastAPI + LangChain + LangGraph** multi-agent backend (Supervisor, Browser MCP Subagent, and External OpenAPI REST Subagent), voice dictation (`/api/transcribe`), and pluggable **In-Memory / PostgreSQL** storage.
- **`@sg-org/dom-driver`** — Framework-agnostic in-page DOM automation driver with animated visual cursor, spotlight callouts, table/console extraction, and MCP JSON-RPC 2.0 adapter.
- **`@sg-org/agent-chat`** — Reusable React component & standalone embeddable IIFE Web Component (`<agent-chat-widget>`) with WebSocket auto-reconnect, multi-select approval cards, voice visualizer, and mobile toasts.
- **`frontend/`** — *Luxe Interiors* interactive showcase storefront demonstrating live on-screen AI browsing assistance.
- **`admin/`** — React Admin Dashboard for managing multiple bots, custom system prompts, capabilities, and external REST/OpenAPI data sources with granular HTTP method permissions.

---

## Project Structure

```text
ai-visualizer/
├── backend/                # Python + FastAPI + LangChain + LangGraph multi-agent server
├── packages/
│   ├── dom-driver/         # Framework-agnostic DOM automation & visual cursor driver
│   └── agent-chat/         # Reusable React chat SDK & standalone IIFE widget bundle
├── frontend/               # Luxe Interiors demo storefront (React 19 + Vite + Tailwind v4)
├── admin/                  # Multi-bot & OpenAPI data-source admin console
└── docs/                   # System architecture & technical specifications
```

---

## 1. Backend Setup (Python + FastAPI)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

Copy `.env.example` to `.env` and configure your environment:

```env
PORT=8080
STORAGE_MODE=memory          # 'memory' (fast local default) or 'postgres'
DATABASE_URL=postgres://<user>:<password>@<host>:<port>/<db>?sslmode=require
BOT_CONFIG_ADMIN_TOKEN=your_secure_admin_token_here

# Model-agnostic LLM configuration (google_genai | openai | anthropic | ollama)
LLM_PROVIDER=google_genai
LLM_MODEL=
GEMINI_API_KEY=your_api_key_here
```

Start the FastAPI server:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8080 --reload
```

- **WebSocket Gateway:** `ws://localhost:8080`
- **REST & Interactive Swagger Docs:** `http://localhost:8080/docs`

Run backend tests:

```bash
pytest -v
```

---

## 2. Build Shared Packages (`dom-driver` & `agent-chat`)

```bash
cd packages/dom-driver
npm install && npm run build

cd ../agent-chat
npm install && npm run build
```

---

## 3. Run the Demo Storefront (`frontend/`)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`, click the AI assistant button, and ask it to filter or explore the catalog — review the **Approve Browser Actions?** card and watch the animated AI cursor execute and verify each step on screen.

---

## 4. Run the Bot Admin Console (`admin/`)

```bash
cd admin
npm install
npm run dev
```

Authenticate using your `BOT_CONFIG_ADMIN_TOKEN` to create custom bots, tailor system prompts, toggle browser capabilities, and attach external OpenAPI/REST data sources with allowed HTTP method guardrails.

---

## Documentation Index

| Document | Description |
|---|---|
| [backend/README.md](./backend/README.md) | Python FastAPI + LangChain + LangGraph setup, storage modes, Docker & tests |
| [backend/docs/openapi.yaml](./backend/docs/openapi.yaml) | OpenAPI 3.0.3 REST contract (`/health`, `/api/bots`, `/api/conversations`, `/api/transcribe`) |
| [backend/docs/asyncapi.yaml](./backend/docs/asyncapi.yaml) | AsyncAPI 3.0.0 WebSocket & MCP JSON-RPC 2.0 protocol specification |
| [packages/dom-driver/README.md](./packages/dom-driver/README.md) | Framework-agnostic DOM observation, cursor animation, ActionRegistry & MCP adapter reference |
| [packages/agent-chat/README.md](./packages/agent-chat/README.md) | React Chat SDK props, standalone IIFE `<agent-chat-widget>` embedding & remote diagnostic logger |
| [frontend/README.md](./frontend/README.md) | *Luxe Interiors* showcase storefront configuration & scripts |
| [admin/README.md](./admin/README.md) | Bot & OpenAPI data-source admin dashboard setup & auth |
| [docs/architecture/high_level_architecture.md](./docs/architecture/high_level_architecture.md) | End-to-end Supervisor, Browser Subagent & External API Subagent topology |
| [docs/architecture/browser_driver_mcp.md](./docs/architecture/browser_driver_mcp.md) | Deep dive into client-side MCP DOM discovery, visual cursor & HITL execution |
| [docs/architecture/ext_data_integration_current.md](./docs/architecture/ext_data_integration_current.md) | Dynamic OpenAPI / Lean Spec discovery & server-side REST execution flow |

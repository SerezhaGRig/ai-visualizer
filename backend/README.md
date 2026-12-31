# AI Visualizer Backend (Python + FastAPI + LangChain + LangGraph)

Multi-agent Human-in-the-Loop AI orchestration backend built with **Python**, **FastAPI**, **WebSockets**, **LangChain**, and **LangGraph**.

---

## Architecture Overview

```text
backend/
├── app/
│   ├── main.py                 # FastAPI app, lifespan, CORS, REST routes & WS gateway
│   ├── ws_handler.py           # WebSocket event router & MCP JSON-RPC 2.0 session handling
│   ├── llm.py                  # Model-agnostic LangChain LLM factory (`init_chat_model`)
│   ├── models.py               # Pydantic schemas (MCP JSON-RPC, ChatMessage, BotConfig, Tools)
│   ├── chatbot/
│   │   ├── graph.py            # Multi-agent StateGraph (`interrupt_before=["client_execution"]`)
│   │   ├── state.py            # Shared GraphState & per-conversation runtime context
│   │   ├── supervisor.py       # Dynamic Supervisor router (`delegate_to_browser`, `delegate_to_external`)
│   │   ├── browser_agent.py    # Browser MCP subagent (`observe_page`, `interact_with_page`)
│   │   ├── external_agent.py   # OpenAPI / REST subagent (`list_sources`, `query_rest`)
│   │   ├── dom_formatter.py    # Token-dense DOM state formatter & element label resolver
│   │   └── response_builder.py # HITL multi-select confirmation card & completion toast builder
│   ├── services/
│   │   ├── bot_config.py       # Bot CRUD service & `BOT_CONFIG_ADMIN_TOKEN` bearer auth
│   │   ├── queue.py            # Per-conversation async execution queue with epoch cancellation
│   │   └── transcription.py    # Voice dictation audio-to-text service (`/api/transcribe`)
│   └── storage/
│       ├── __init__.py         # `StorageManager` (`STORAGE_MODE=memory` or `postgres`)
│       ├── memory.py           # Zero-dependency in-memory stores & `MemorySaver`
│       └── postgres.py         # `psycopg_pool` adapters & `ThreadPoolPostgresSaver`
├── docs/
│   ├── openapi.yaml            # OpenAPI 3.0.3 REST specification
│   └── asyncapi.yaml           # AsyncAPI 3.0.0 WebSocket & MCP event specification
├── tests/
│   └── test_backend.py         # End-to-end REST, WebSocket, MCP & multi-agent test suite
├── Dockerfile                  # Production container image
├── requirements.txt            # Pinned runtime Python dependencies
└── .env.example                # Environment configuration template
```

---

## Quick Start

### 1. Create Virtual Environment & Install Dependencies

```bash
cd backend
python -m venv .venv

# Windows PowerShell
.\.venv\Scripts\Activate.ps1
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

### 2. Configure `.env`

Copy `.env.example` to `.env`:

```env
PORT=8080
CORS_ORIGINS=*

# Storage Mode: 'memory' (fast local default) or 'postgres'
STORAGE_MODE=memory
DATABASE_URL=postgres://<user>:<password>@<host>:<port>/<dbname>?sslmode=require

# Admin bearer token protecting POST/DELETE /api/bots and GET /api/bots
BOT_CONFIG_ADMIN_TOKEN=your_secure_admin_token_here

# Model-agnostic LLM setup (google_genai | openai | anthropic | ollama)
LLM_PROVIDER=google_genai
LLM_MODEL=
LLM_TEMPERATURE=0

# Voice transcription (google_genai | openai)
VOICE_PROVIDER=google_genai
VOICE_MODEL=

# Provider API key(s)
GEMINI_API_KEY=your_api_key_here
```

> **Using another LLM provider:** LangChain's `init_chat_model` allows switching providers via `LLM_PROVIDER` and `LLM_MODEL` (install the matching LangChain integration package, e.g. `langchain-openai`, `langchain-anthropic`, or `langchain-ollama`, and set its API key).

### 3. Run the Server

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8080 --reload
```

- **Interactive Swagger UI:** `http://localhost:8080/docs`
- **OpenAPI JSON:** `http://localhost:8080/openapi.json`
- **WebSocket Gateway:** `ws://localhost:8080`

---

## REST API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Health check & active `storage_mode` (`memory` or `postgres`). |
| `GET` | `/api/bots` | `Bearer <BOT_CONFIG_ADMIN_TOKEN>` | List all configured bots. |
| `GET` | `/api/bots/{bot_id}` | Public | Fetch public bot metadata/capabilities (falls back to `default`). |
| `POST` | `/api/bots/{bot_id}` | `Bearer <BOT_CONFIG_ADMIN_TOKEN>` | Create or update a bot configuration (system prompt, capabilities, external OpenAPI data sources). |
| `DELETE` | `/api/bots/{bot_id}` | `Bearer <BOT_CONFIG_ADMIN_TOKEN>` | Delete a bot configuration. |
| `GET` | `/api/conversations/{conversation_id}/messages` | Public | Retrieve conversation history for chat rehydration. |
| `POST` | `/api/transcribe` | Public | Multipart `audio` upload returning `{ "text": "..." }`. |

See [docs/openapi.yaml](./docs/openapi.yaml) for full schemas and [docs/asyncapi.yaml](./docs/asyncapi.yaml) for the WebSocket & MCP JSON-RPC event contract.

---

## Storage Modes

- **`STORAGE_MODE=memory` (default):** Zero external database required; uses `MemorySaver` and in-memory stores for instant local runs and demos.
- **`STORAGE_MODE=postgres`:** Connects to `DATABASE_URL` via `psycopg_pool`, auto-provisions the `conversations`, `messages`, `tool_approvals`, and `bot_configs` tables alongside LangGraph checkpoint tables, and executes checkpoint I/O through `ThreadPoolPostgresSaver` (compatible with both Unix `SelectorEventLoop` and Windows `ProactorEventLoop`).

---

## Running Tests & Docker

```bash
# Install pytest in your venv (excluded from runtime requirements.txt)
pip install pytest
pytest -v
```

```bash
# Build & run via Docker
docker build -t ai-visualizer-backend .
docker run --rm -p 8080:8080 --env-file .env ai-visualizer-backend
```

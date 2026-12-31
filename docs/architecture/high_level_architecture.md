# High-Level System Architecture

This diagram shows how the Python FastAPI + LangGraph Multi-Agent Backend coordinates browser automation over MCP JSON-RPC and server-side external API retrieval.

```mermaid
graph TD
    classDef ui fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef core fill:#f3e5f5,stroke:#7b1fa2,stroke-width:3px
    classDef dom fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    classDef admin fill:#fff3e0,stroke:#e65100,stroke-width:2px

    subgraph Frontend ["React Client Environment"]
        Chat["@sg-org/agent-chat Component / IIFE Widget"]
        DomDriver["@sg-org/dom-driver (Visual Cursor, Spotlight & MCP Adapter)"]
        Chat ---|"Executes locally"| DomDriver
    end

    subgraph Admin ["Admin Dashboard"]
        AdminUI["Bot Config & OpenAPI Data Source Manager"]
    end

    subgraph Backend ["Python FastAPI + LangGraph Orchestration Layer"]
        direction TB
        Supervisor["Supervisor Agent (Router)"]
        BrowserAgent["Browser Automation Subagent"]
        ExternalServiceAgent["External REST / OpenAPI Subagent"]
        Storage[("In-Memory or PostgreSQL Storage & Checkpointer")]
        ThirdPartyAPIs[("Third-Party REST APIs")]

        Supervisor --->|"Delegates UI Tasks"| BrowserAgent
        Supervisor -->|"Delegates Data Tasks"| ExternalServiceAgent
        ExternalServiceAgent <-->|"HTTP (Allowed Methods Guardrail)"| ThirdPartyAPIs
        Supervisor --- Storage
    end

    BrowserAgent <-->|"MCP JSON-RPC 2.0 over WebSockets"| Chat
    AdminUI <-->|"REST /api/bots (Bearer Auth)"| Backend

    class Frontend,Chat ui
    class DomDriver dom
    class Admin,AdminUI admin
    class Backend,Supervisor,BrowserAgent,ExternalServiceAgent,Storage,ThirdPartyAPIs core
```

## Key Architectural Highlights
- **Supervisor Multi-Agent Pattern:** A lightweight supervisor node routes user intents either directly as conversational replies, to the **Browser Subagent** (for live DOM observation and Human-in-the-Loop UI actions), or to the **External API Subagent** (for querying OpenAPI-documented REST endpoints configured per bot).
- **MCP JSON-RPC over WebSockets:** Browser tool discovery (`tools.list_request`) and tool execution (`tools.execute` / `tools.response`) speak standardized JSON-RPC 2.0 messages directly to `@sg-org/dom-driver` inside the browser — no headless browser server required.
- **Human-in-the-Loop Checkpoints:** Read-only inspections (`observe_page`) execute automatically, while mutating actions (`interact_with_page`) pause at LangGraph `interrupt_before=["client_execution"]` checkpoints and render multi-select **Approve / Cancel** cards in chat.
- **Pluggable Storage Modes:** Switch seamlessly between zero-dependency `STORAGE_MODE=memory` for instant local demos and persistent `STORAGE_MODE=postgres` (`PostgreSQL` tables + `PostgresSaver` thread-pooled checkpointer) for production.

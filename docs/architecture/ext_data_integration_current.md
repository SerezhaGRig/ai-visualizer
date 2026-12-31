# External Data Integration Architecture


This document describes the high-level architecture of the External Data Integration capability within the AI Visualizer.

## Architecture Diagram

```mermaid
graph TD
    classDef core fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    classDef ext fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef db fill:#fce4ec,stroke:#c62828,stroke-width:2px

    subgraph Backend
        Supervisor["Supervisor Agent"]
        ExternalAgent["External Service Subagent"]
        Supervisor -->|"Delegate Task"| ExternalAgent
    end

    subgraph Connectors ["Connector Layer"]
        REST["REST Connector"]
    end

    subgraph ExternalSystems ["Third-Party Systems"]
        RestAPI["REST APIs"]:::db
    end

    ExternalAgent -->|"Query REST APIs"| REST
    REST --> RestAPI

    class Backend,Supervisor core
    class Connectors,ExternalAgent,REST ext
```

## 1. Subagent Architecture

The External Service Subagent operates entirely on the backend server. It is designed to interpret user requests requiring external data, discover available data sources, execute the necessary queries, and synthesize the results into a cohesive answer for the user.

- **Execution Model**: The agent executes its tasks without requiring round-trips to the frontend for tool execution.
- **Available Capabilities**: The agent is equipped with two primary capabilities:
  - Discovering available external APIs and their documentation.
  - Executing HTTP requests against those discovered endpoints.

## 2. Supported Connectors (`backend/app/chatbot/external_agent.py`)

The Python FastAPI backend implements an asynchronous REST Connector (`httpx.AsyncClient`) to integrate with external systems:
- **HTTP Methods & Guardrails**: Supports `GET`, `POST`, `PUT`, `PATCH`, and `DELETE`, strictly filtered and enforced against each data source's `allowedMethods` list configured via `/api/bots`.
- **Parameter Binding**: Dynamic injection of path parameters (`/users/{id}` or `/users/:id`), URL query strings, and JSON request bodies.
- **Authentication**: Supports `bearer` tokens, custom `api_key` headers (`x-api-key` default), and HTTP `basic` authentication — stored server-side on the bot configuration and never exposed to the browser client.

## 3. Data Source Management

Data sources are managed dynamically **per conversation**.

- **Conversation Store**: Data source configurations are stored securely and isolated per chat session.
- **Isolation**: This architectural choice ensures that different chat sessions can securely have access to different external APIs or authentication tokens without leaking context.

## 4. API Discovery (Spec Fetching)

To inform the subagent about how to correctly interact with an external API, the system uses dynamic specification fetching.

- **Spec URLs**: Data source configurations can define a URL pointing to their API schema.
- **Format Support**: The system natively supports a custom "Lean" JSON structure specifically designed for the agent. If the fetched specification is instead a standard **OpenAPI** specification, it is automatically parsed and converted into this Lean format on the fly.
- **Caching**: To prevent redundant network requests and improve latency, fetched specifications are cached locally.

### Lean Spec Format Example
If you are defining a custom specification rather than using OpenAPI, the `specUrl` must return a JSON structure matching the agent's internal format:

```json
{
  "name": "My Custom API",
  "description": "A simplified API description",
  "endpoints": [
    {
      "id": "get-user",
      "method": "GET",
      "path": "/users/{id}",
      "description": "Gets a user by ID",
      "pathParams": [
        { "name": "id", "description": "The user's ID", "required": true }
      ]
    }
  ]
}
```

## 5. Execution Flow

The following sequence diagram outlines how the External Service Subagent processes a user request from start to finish:

```mermaid
sequenceDiagram
    participant User
    participant Supervisor
    participant Agent as External Subagent
    participant Tool as Connector Tools
    participant Ext as External API (specUrl)

    User->>Supervisor: "Get the latest sales data"
    Supervisor->>Agent: Delegate Request
    
    Note over Agent,Tool: 1. Discovery Phase
    Agent->>Tool: Request list of available endpoints
    Tool->>Ext: Fetch API Specifications (OpenAPI / Lean Spec)
    Ext-->>Tool: Return API Specs
    Tool-->>Agent: Return parsed list of endpoints
    
    Note over Agent,Tool: 2. Selection & Execution Phase
    Agent->>Agent: Select endpoint matching user request
    Agent->>Tool: Execute REST query with parameters
    Tool->>Ext: Make HTTP Request (GET/POST)
    Ext-->>Tool: JSON Response
    Tool-->>Agent: Structured Data Result
    
    Note over Agent,Supervisor: 3. Synthesis Phase
    Agent->>Supervisor: Return synthesized answer
    Supervisor->>User: "The latest sales data is..."
```

1. **User Request**: The user asks a question requiring external data.
2. **Discovery**: The subagent invokes its discovery capability to find out what endpoints are available.
3. **Spec Resolution**: The system fetches the configured `specUrl` (which can be an OpenAPI schema or a custom Lean spec) and presents a summarized list of endpoints to the subagent.
4. **Execution**: The subagent selects the endpoint that best solves the user's request, formulates an HTTP request, and executes the query with the necessary parameters.
5. **Retrieval**: The connector executes the request, retrieves the JSON response, and feeds it back to the subagent.
6. **Final Response**: The subagent summarizes the raw data into a human-readable answer and returns it to the user.

/* ------------------------------------------------------------------ */
/*  @sg-org/dom-driver  ·  MCP JSON-RPC 2.0 Types                    */
/* ------------------------------------------------------------------ */

export interface McpToolCallRequest {
  jsonrpc: "2.0";
  id: string;
  method: "tools/call";
  params: {
    name: string;
    arguments: Record<string, unknown>;
  };
}

export interface McpToolCallResponse {
  jsonrpc: "2.0";
  id: string;
  result?: {
    content: McpContentItem[];
    isError?: boolean;
  };
  error?: { code: number; message: string; data?: unknown };
}

export interface McpContentItem {
  type: "text" | "image" | "resource";
  text?: string;
  data?: string;
  mimeType?: string;
}

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface McpToolListResponse {
  jsonrpc: "2.0";
  id: string;
  result: {
    tools: McpToolDefinition[];
  };
}

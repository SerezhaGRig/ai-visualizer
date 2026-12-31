import { apiClient } from "./apiClient";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface BotDataSource {
  id: string;
  baseUrl: string;
  specUrl?: string;
  allowedMethods?: HttpMethod[];
  auth?: {
    type: "bearer" | "api_key" | "basic";
    token: string;
    headerName?: string;
  };
  headers?: Record<string, string>;
}

export interface BotConfig {
  id: string;
  name: string;
  systemPrompt?: string;
  dataSources?: BotDataSource[];
  capabilities?: string[];
}

export const botService = {
  // Get all bot configs
  getAllBots: async (): Promise<BotConfig[]> => {
    const response = await apiClient.get<BotConfig[]>("/bots");
    return response.data;
  },

  // Get a single bot config by ID
  getBotById: async (id: string): Promise<BotConfig> => {
    const response = await apiClient.get<BotConfig>(`/bots/${id}`);
    return response.data;
  },

  // Create or Update a bot config
  saveBot: async (id: string, config: BotConfig): Promise<void> => {
    await apiClient.post(`/bots/${id}`, config);
  },

  // Delete a bot config
  deleteBot: async (id: string): Promise<void> => {
    await apiClient.delete(`/bots/${id}`);
  },
};

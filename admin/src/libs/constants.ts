import type { HttpMethod } from "../api/bots.service";

export const ALL_HTTP_METHODS: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];

export const PRESETS = [
  { label: "Read Only", methods: ["GET"] as HttpMethod[], description: "Allow only GET queries" },
  { label: "No Delete", methods: ["GET", "POST", "PUT", "PATCH"] as HttpMethod[], description: "Allow GET, POST, PUT, PATCH (no DELETE)" },
  { label: "Full Access", methods: ["GET", "POST", "PUT", "PATCH", "DELETE"] as HttpMethod[], description: "Allow all operations" },
] as const;

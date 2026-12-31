import type { BotDataSource } from "../../../api/bots.service";

interface DataSourceAuthControlProps {
  auth?: BotDataSource["auth"];
  disabled?: boolean;
  onAuthChange: (field: "type" | "token" | "headerName", value: string) => void;
  onRemoveAuth: () => void;
}

export function DataSourceAuthControl({
  auth,
  disabled,
  onAuthChange,
  onRemoveAuth,
}: DataSourceAuthControlProps) {
  return (
    <div className="pt-2 border-t">
      {!auth ? (
        <button
          type="button"
          onClick={() => onAuthChange("type", "bearer")}
          disabled={disabled}
          className="text-xs font-medium text-primary hover:underline cursor-pointer disabled:opacity-50"
        >
          + Add Authentication
        </button>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Authentication Configuration <span className="text-destructive">*</span>
            </span>
            <button
              type="button"
              onClick={onRemoveAuth}
              disabled={disabled}
              className="text-xs font-medium text-destructive hover:underline cursor-pointer disabled:opacity-50"
            >
              Remove Auth
            </button>
          </div>
          <div className="grid grid-cols-[1fr_2fr] gap-4">
            <select
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm disabled:opacity-50"
              value={auth.type}
              onChange={(e) => onAuthChange("type", e.target.value)}
              disabled={disabled}
            >
              <option value="bearer">Bearer Token</option>
              <option value="api_key">API Key</option>
              <option value="basic">Basic Auth</option>
            </select>
            <input
              type="password"
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm disabled:opacity-50"
              value={auth.token}
              onChange={(e) => onAuthChange("token", e.target.value)}
              disabled={disabled}
              placeholder="Token or Key value..."
            />
          </div>
          {auth.type === "api_key" && (
            <input
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm disabled:opacity-50"
              value={auth.headerName || ""}
              onChange={(e) => onAuthChange("headerName", e.target.value)}
              disabled={disabled}
              placeholder="Custom Header Name (e.g. X-API-Key)"
            />
          )}
        </div>
      )}
    </div>
  );
}

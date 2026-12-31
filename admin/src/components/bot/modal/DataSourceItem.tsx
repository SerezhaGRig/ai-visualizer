import { Trash2, Key, Globe } from "lucide-react";
import type { BotDataSource, HttpMethod } from "../../../api/bots.service";
import { AllowedOperationsControl } from "./AllowedOperationsControl";
import { DataSourceAuthControl } from "./DataSourceAuthControl";

interface DataSourceItemProps {
  dataSource: BotDataSource;
  index: number;
  disabled?: boolean;
  onChange: <K extends keyof BotDataSource>(index: number, field: K, value: BotDataSource[K]) => void;
  onRemove: (index: number) => void;
  onApplyPreset: (index: number, methods: HttpMethod[]) => void;
  onToggleMethod: (index: number, method: HttpMethod) => void;
  onAuthChange: (index: number, field: "type" | "token" | "headerName", value: string) => void;
  onRemoveAuth: (index: number) => void;
}

export function DataSourceItem({
  dataSource,
  index,
  disabled,
  onChange,
  onRemove,
  onApplyPreset,
  onToggleMethod,
  onAuthChange,
  onRemoveAuth,
}: DataSourceItemProps) {
  return (
    <div className="border rounded-lg p-4 bg-muted/10 space-y-4 relative group">
      <button
        type="button"
        onClick={() => onRemove(index)}
        disabled={disabled}
        className="absolute right-3 top-3 p-1.5 rounded-md hover:bg-destructive/10 text-destructive opacity-50 group-hover:opacity-100 transition-opacity cursor-pointer disabled:opacity-30"
        title="Remove Data Source"
      >
        <Trash2 className="w-4 h-4" />
      </button>

      <div className="grid grid-cols-[1fr_2fr] gap-4 pr-8">
        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Source ID <span className="text-destructive">*</span>
          </label>
          <div className="relative">
            <Key className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" />
            <input
              className="flex h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 py-1 text-sm disabled:opacity-50"
              value={dataSource.id}
              onChange={(e) => onChange(index, "id", e.target.value)}
              disabled={disabled}
              placeholder="e.g. pokemon-api"
            />
          </div>
        </div>
        <div className="grid gap-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Base URL <span className="text-destructive">*</span>
          </label>
          <div className="relative">
            <Globe className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" />
            <input
              className="flex h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 py-1 text-sm disabled:opacity-50"
              value={dataSource.baseUrl}
              onChange={(e) => onChange(index, "baseUrl", e.target.value)}
              disabled={disabled}
              placeholder="https://api.example.com/v1"
            />
          </div>
        </div>
      </div>

      <div className="grid gap-1.5">
        <label className="text-xs font-medium text-muted-foreground">
          OpenAPI Spec URL <span className="font-normal">(Optional)</span>
        </label>
        <input
          className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm disabled:opacity-50"
          value={dataSource.specUrl || ""}
          onChange={(e) => onChange(index, "specUrl", e.target.value)}
          disabled={disabled}
          placeholder="https://api.example.com/openapi.yaml"
        />
      </div>

      <AllowedOperationsControl
        allowedMethods={dataSource.allowedMethods}
        disabled={disabled}
        onApplyPreset={(methods) => onApplyPreset(index, methods)}
        onToggleMethod={(method) => onToggleMethod(index, method)}
      />

      <DataSourceAuthControl
        auth={dataSource.auth}
        disabled={disabled}
        onAuthChange={(field, val) => onAuthChange(index, field, val)}
        onRemoveAuth={() => onRemoveAuth(index)}
      />
    </div>
  );
}

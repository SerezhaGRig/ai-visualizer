import { Plus } from "lucide-react";
import type { BotDataSource, HttpMethod } from "../../../api/bots.service";
import { DataSourceItem } from "./DataSourceItem";

interface BotDataSourcesSectionProps {
  dataSources: BotDataSource[];
  loading: boolean;
  onAddDataSource: () => void;
  onRemoveDataSource: (index: number) => void;
  onChangeDataSource: <K extends keyof BotDataSource>(
    index: number,
    field: K,
    value: BotDataSource[K]
  ) => void;
  onApplyPreset: (index: number, methods: HttpMethod[]) => void;
  onToggleMethod: (index: number, method: HttpMethod) => void;
  onAuthChange: (index: number, field: "type" | "token" | "headerName", value: string) => void;
  onRemoveAuth: (index: number) => void;
}

export function BotDataSourcesSection({
  dataSources,
  loading,
  onAddDataSource,
  onRemoveDataSource,
  onChangeDataSource,
  onApplyPreset,
  onToggleMethod,
  onAuthChange,
  onRemoveAuth,
}: BotDataSourcesSectionProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium">
          Data Sources <span className="text-muted-foreground font-normal">(Optional)</span>
        </label>
        <button
          type="button"
          onClick={onAddDataSource}
          disabled={loading}
          className="inline-flex gap-1.5 items-center justify-center rounded-md text-xs font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground h-8 px-3 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Data Source
        </button>
      </div>

      {dataSources.length === 0 ? (
        <div className="border border-dashed rounded-lg p-6 text-center text-sm text-muted-foreground bg-muted/20">
          No data sources configured. Click "Add Data Source" to add one.
        </div>
      ) : (
        <div className="space-y-4">
          {dataSources.map((ds, index) => (
            <DataSourceItem
              key={index}
              index={index}
              dataSource={ds}
              disabled={loading}
              onChange={onChangeDataSource}
              onRemove={onRemoveDataSource}
              onApplyPreset={onApplyPreset}
              onToggleMethod={onToggleMethod}
              onAuthChange={onAuthChange}
              onRemoveAuth={onRemoveAuth}
            />
          ))}
        </div>
      )}
    </div>
  );
}

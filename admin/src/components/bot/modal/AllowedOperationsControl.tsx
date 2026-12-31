import { ShieldCheck } from "lucide-react";
import type { HttpMethod } from "../../../api/bots.service";

import { ALL_HTTP_METHODS, PRESETS } from "../../../libs/constants";

interface AllowedOperationsControlProps {
  allowedMethods?: HttpMethod[];
  disabled?: boolean;
  onApplyPreset: (methods: HttpMethod[]) => void;
  onToggleMethod: (method: HttpMethod) => void;
}

const METHOD_STYLES: Record<HttpMethod, { active: string; inactive: string }> = {
  GET: {
    active: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/40 font-semibold",
    inactive: "text-muted-foreground/70 border-input",
  },
  POST: {
    active: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/40 font-semibold",
    inactive: "text-muted-foreground/70 border-input",
  },
  PUT: {
    active: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/40 font-semibold",
    inactive: "text-muted-foreground/70 border-input",
  },
  PATCH: {
    active: "bg-purple-500/15 text-purple-700 dark:text-purple-400 border-purple-500/40 font-semibold",
    inactive: "text-muted-foreground/70 border-input",
  },
  DELETE: {
    active: "bg-rose-500/15 text-rose-700 dark:text-rose-400 border-rose-500/40 font-semibold",
    inactive: "text-muted-foreground/70 border-input",
  },
};

export function AllowedOperationsControl({
  allowedMethods,
  disabled,
  onApplyPreset,
  onToggleMethod,
}: AllowedOperationsControlProps) {
  const currentMethods = allowedMethods || ALL_HTTP_METHODS;

  return (
    <div className="space-y-2 pt-2 border-t">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Allowed Operations</span>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-[11px] text-muted-foreground mr-1">Presets:</span>
          {PRESETS.map((preset) => {
            const isActive =
              preset.methods.length === currentMethods.length &&
              preset.methods.every((m) => currentMethods.includes(m));
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onApplyPreset(preset.methods)}
                disabled={disabled}
                title={preset.description}
                className={`px-2 py-0.5 text-xs rounded border transition-colors cursor-pointer ${
                  isActive
                    ? "bg-primary text-primary-foreground border-primary font-medium shadow-xs"
                    : "bg-background hover:bg-accent hover:text-accent-foreground border-input text-muted-foreground"
                } disabled:opacity-50`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {ALL_HTTP_METHODS.map((method) => {
          const isSelected = currentMethods.includes(method);
          const style = METHOD_STYLES[method];

          return (
            <button
              key={method}
              type="button"
              onClick={() => onToggleMethod(method)}
              disabled={disabled}
              className={`inline-flex items-center rounded-md text-xs px-2.5 py-1 border transition-all cursor-pointer ${
                isSelected
                  ? style.active
                  : `bg-background hover:bg-accent opacity-60 ${style.inactive}`
              } disabled:opacity-50`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full mr-1.5 ${
                  isSelected ? "bg-current" : "bg-muted-foreground/40"
                }`}
              />
              {method}
            </button>
          );
        })}
      </div>

      {(!allowedMethods || allowedMethods.length === 0) && (
        <p className="text-[11px] text-destructive font-medium">
          Warning: At least one operation must be selected, otherwise all queries to this source will be blocked.
        </p>
      )}
    </div>
  );
}

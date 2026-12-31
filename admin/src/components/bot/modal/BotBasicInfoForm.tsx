interface BotBasicInfoFormProps {
  id: string;
  name: string;
  systemPrompt: string;
  capabilities: string[];
  isEditing: boolean;
  loading: boolean;
  onIdChange: (val: string) => void;
  onNameChange: (val: string) => void;
  onSystemPromptChange: (val: string) => void;
  onToggleCapability: (cap: string) => void;
}

export function BotBasicInfoForm({
  id,
  name,
  systemPrompt,
  capabilities,
  isEditing,
  loading,
  onIdChange,
  onNameChange,
  onSystemPromptChange,
  onToggleCapability,
}: BotBasicInfoFormProps) {
  return (
    <>
      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <label className="text-sm font-medium">
            Bot ID (Unique) <span className="text-destructive">*</span>
          </label>
          <input
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm disabled:opacity-50"
            value={id}
            onChange={(e) => onIdChange(e.target.value)}
            disabled={isEditing || loading}
            placeholder="e.g. my-custom-bot"
          />
        </div>

        <div className="grid gap-2">
          <label className="text-sm font-medium">
            Display Name <span className="text-destructive">*</span>
          </label>
          <input
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm disabled:opacity-50"
            value={name}
            onChange={(e) => onNameChange(e.target.value)}
            disabled={loading}
            placeholder="e.g. Sales Bot"
          />
        </div>
      </div>

      <div className="grid gap-2">
        <label className="text-sm font-medium">
          Capabilities <span className="text-muted-foreground font-normal">(Optional)</span>
        </label>
        <div className="flex gap-2">
          {["browser"].map((cap) => {
            const isSelected = capabilities.includes(cap);
            return (
              <button
                key={cap}
                type="button"
                onClick={() => onToggleCapability(cap)}
                disabled={loading}
                className={`inline-flex items-center justify-center rounded-md text-sm font-medium h-9 px-4 border transition-colors ${
                  isSelected
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-accent hover:text-accent-foreground border-input"
                } disabled:opacity-50`}
              >
                {cap.charAt(0).toUpperCase() + cap.slice(1)}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-2">
        <label className="text-sm font-medium">
          System Prompt <span className="text-muted-foreground font-normal">(Optional)</span>
        </label>
        <textarea
          className="flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm disabled:opacity-50"
          value={systemPrompt}
          onChange={(e) => onSystemPromptChange(e.target.value)}
          disabled={loading}
          placeholder="You are a helpful assistant..."
        />
      </div>
    </>
  );
}

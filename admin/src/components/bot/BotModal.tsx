import * as Dialog from "@radix-ui/react-dialog";
import { X, Save, Loader2 } from "lucide-react";
import type { BotConfig } from "../../api/bots.service";
import { useBotForm } from "../../hooks/useBotForm";
import { BotBasicInfoForm } from "./modal/BotBasicInfoForm";
import { BotDataSourcesSection } from "./modal/BotDataSourcesSection";

interface BotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  botToEdit: BotConfig | null;
}

export function BotModal({ isOpen, onClose, onSaved, botToEdit }: BotModalProps) {
  const isEditing = !!botToEdit;
  const form = useBotForm(botToEdit, isOpen, onSaved, onClose);

  return (
    <Dialog.Root open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50" />
        <Dialog.Content className="fixed left-[50%] top-[50%] z-50 grid w-full max-w-3xl max-h-[90vh] overflow-y-auto translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg sm:rounded-lg">
          <div className="flex flex-col space-y-1.5">
            <Dialog.Title className="text-xl font-semibold leading-none tracking-tight">
              {isEditing ? "Edit Bot Configuration" : "Create New Bot"}
            </Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">
              {isEditing ? `Viewing details for ${botToEdit.name}.` : "Register a new bot."}
            </Dialog.Description>
          </div>

          {form.error && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive px-3 py-2 rounded-md text-sm font-medium">
              {form.error}
            </div>
          )}

          <div className="grid gap-6 py-4">
            <BotBasicInfoForm
              id={form.id}
              name={form.name}
              systemPrompt={form.systemPrompt}
              capabilities={form.capabilities}
              isEditing={isEditing}
              loading={form.loading}
              onIdChange={form.setId}
              onNameChange={form.setName}
              onSystemPromptChange={form.setSystemPrompt}
              onToggleCapability={form.handleToggleCapability}
            />
            <BotDataSourcesSection
              dataSources={form.dataSources}
              loading={form.loading}
              onAddDataSource={form.handleAddDataSource}
              onRemoveDataSource={form.handleRemoveDataSource}
              onChangeDataSource={form.handleDataSourceChange}
              onApplyPreset={form.handleApplyPreset}
              onToggleMethod={form.handleToggleMethod}
              onAuthChange={form.handleAuthChange}
              onRemoveAuth={form.handleRemoveAuth}
            />
          </div>

          <div className="flex justify-end gap-2 mt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={form.loading}
              className="rounded-md text-sm font-medium border border-input bg-background hover:bg-accent h-10 px-4 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={form.handleSave}
              disabled={form.loading || !form.id || !form.name}
              className="inline-flex items-center rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 shadow disabled:opacity-50 cursor-pointer"
            >
              {form.loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
              Save Bot
            </button>
          </div>

          <Dialog.Close asChild>
            <button type="button" className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100 cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

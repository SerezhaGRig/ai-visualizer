import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

interface AuthDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  tokenInput: string;
  onTokenInputChange: (val: string) => void;
  onSave: () => void;
  onClear: () => void;
}

export function AuthDialog({
  isOpen,
  onOpenChange,
  tokenInput,
  onTokenInputChange,
  onSave,
  onClear,
}: AuthDialogProps) {
  return (
    <Dialog.Root open={isOpen} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50" />
        <Dialog.Content className="fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border bg-background p-6 shadow-lg sm:rounded-lg">
          <div className="flex flex-col space-y-1.5 text-center sm:text-left">
            <Dialog.Title className="text-lg font-semibold leading-none tracking-tight">Authentication</Dialog.Title>
            <Dialog.Description className="text-sm text-muted-foreground">
              Enter your BOT_CONFIG_ADMIN_TOKEN to access and manage bot configurations. This is saved locally.
            </Dialog.Description>
          </div>

          <div className="grid gap-4 py-4">
            <input
              type="password"
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              placeholder="Enter Admin Token..."
              value={tokenInput}
              onChange={(e) => onTokenInputChange(e.target.value)}
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2">
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-input hover:bg-accent hover:text-accent-foreground h-10 py-2 px-4 mt-2 sm:mt-0 cursor-pointer"
            >
              Clear Token
            </button>
            <button
              type="button"
              onClick={onSave}
              className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-10 py-2 px-4 shadow cursor-pointer"
            >
              Save & Apply
            </button>
          </div>

          <Dialog.Close asChild>
            <button type="button" className="absolute right-4 top-4 rounded-sm opacity-70 hover:opacity-100 cursor-pointer">
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

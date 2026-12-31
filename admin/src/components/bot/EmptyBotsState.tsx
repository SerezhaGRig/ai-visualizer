import { Key } from "lucide-react";

interface EmptyBotsStateProps {
  onAuthenticate: () => void;
}

export function EmptyBotsState({ onAuthenticate }: EmptyBotsStateProps) {
  return (
    <div className="col-span-full border-2 border-dashed rounded-lg p-12 text-center flex flex-col items-center justify-center text-muted-foreground bg-card/50">
      <Key className="h-10 w-10 mb-4 text-muted-foreground/50" />
      <p className="text-base font-medium text-foreground">No bots found or unauthorized</p>
      <p className="text-sm mt-1 mb-4">Please set your authentication token to view and manage bots.</p>
      <button
        type="button"
        onClick={onAuthenticate}
        className="inline-flex items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 h-10 py-2 px-4 shadow cursor-pointer"
      >
        Authenticate Now
      </button>
    </div>
  );
}

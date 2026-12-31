import { Key } from "lucide-react";

interface AdminHeaderProps {
  onOpenAuth: () => void;
}

export function AdminHeader({ onOpenAuth }: AdminHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">AI Visualizer Admin</h1>
        <p className="text-muted-foreground mt-1">Manage bot configurations and system settings.</p>
      </div>

      <button
        type="button"
        onClick={onOpenAuth}
        className="inline-flex items-center gap-2 justify-center rounded-md text-sm font-medium border border-input hover:bg-accent hover:text-accent-foreground h-10 py-2 px-4 shadow-sm cursor-pointer"
      >
        <Key className="w-4 h-4" />
        Auth Token
      </button>
    </header>
  );
}

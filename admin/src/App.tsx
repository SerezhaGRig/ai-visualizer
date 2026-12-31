import { Plus } from "lucide-react";
import { BotModal } from "./components/bot/BotModal";
import { AdminHeader } from "./components/layout/AdminHeader";
import { AuthDialog } from "./components/auth/AuthDialog";
import { BotCard } from "./components/bot/BotCard";
import { EmptyBotsState } from "./components/bot/EmptyBotsState";
import { useBots } from "./hooks/useBots";
import "./index.css";

function App() {
  const {
    tokenInput,
    setTokenInput,
    bots,
    error,
    isAuthOpen,
    setIsAuthOpen,
    isBotModalOpen,
    setIsBotModalOpen,
    botToEdit,
    fetchBots,
    handleSaveToken,
    handleClearToken,
    handleDeleteBot,
    openCreateModal,
    openEditModal,
  } = useBots();

  return (
    <div className="min-h-screen bg-background text-foreground p-8 font-sans">
      <div className="max-w-4xl mx-auto space-y-8">
        <AdminHeader onOpenAuth={() => setIsAuthOpen(true)} />
        <AuthDialog
          isOpen={isAuthOpen}
          onOpenChange={setIsAuthOpen}
          tokenInput={tokenInput}
          onTokenInputChange={setTokenInput}
          onSave={handleSaveToken}
          onClear={handleClearToken}
        />

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-md text-sm font-medium shadow-sm">
            {error}
          </div>
        )}

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight">Registered Bots</h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-md text-sm font-medium border border-input bg-background hover:bg-accent hover:text-accent-foreground shadow-sm h-9 px-3 cursor-pointer"
                onClick={fetchBots}
              >
                Refresh
              </button>
              <button
                type="button"
                className="inline-flex gap-2 items-center justify-center rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 shadow h-9 px-3 cursor-pointer"
                onClick={openCreateModal}
              >
                <Plus className="w-4 h-4" />
                Create Bot
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {bots.length === 0 && !error && <EmptyBotsState onAuthenticate={() => setIsAuthOpen(true)} />}
            {bots.map((bot) => (
              <BotCard key={bot.id} bot={bot} onEdit={openEditModal} onDelete={handleDeleteBot} />
            ))}
          </div>
        </section>

        <BotModal
          isOpen={isBotModalOpen}
          onClose={() => setIsBotModalOpen(false)}
          botToEdit={botToEdit}
          onSaved={fetchBots}
        />
      </div>
    </div>
  );
}

export default App;

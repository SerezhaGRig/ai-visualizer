import { useState, useEffect } from "react";
import { botService, type BotConfig } from "../api/bots.service";
import { useAuth } from "../contexts/AuthContext";

export function useBots() {
  const { state: authState, dispatch: authDispatch } = useAuth();
  const [tokenInput, setTokenInput] = useState(authState.token || "");
  const [bots, setBots] = useState<BotConfig[]>([]);
  const [error, setError] = useState("");
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isBotModalOpen, setIsBotModalOpen] = useState(false);
  const [botToEdit, setBotToEdit] = useState<BotConfig | null>(null);

  const fetchBots = async () => {
    try {
      setError("");
      const data = await botService.getAllBots();
      setBots(data);
    } catch (err: unknown) {
      if (err && typeof err === "object" && "response" in err) {
        const resp = (err as { response?: { data?: { error?: string } } }).response;
        setError(resp?.data?.error || "Failed to fetch bots. Ensure your admin token is set and correct.");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to fetch bots. Ensure your admin token is set and correct.");
      }
    }
  };

  const handleSaveToken = () => {
    authDispatch({ type: 'LOGIN', payload: tokenInput });
    setIsAuthOpen(false);
  };

  const handleClearToken = () => {
    authDispatch({ type: 'LOGOUT' });
    setTokenInput("");
    setBots([]);
    setIsAuthOpen(false);
  };

  const handleDeleteBot = async (botId: string, botName: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete the bot "${botName}" (${botId})?`)) return;
    try {
      setError("");
      await botService.deleteBot(botId);
      await fetchBots();
    } catch (err: unknown) {
      if (err && typeof err === "object" && "response" in err) {
        const resp = (err as { response?: { data?: { error?: string } } }).response;
        setError(resp?.data?.error || "Failed to delete bot.");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to delete bot.");
      }
    }
  };

  const openCreateModal = () => {
    setBotToEdit(null);
    setIsBotModalOpen(true);
  };

  const openEditModal = (bot: BotConfig) => {
    setBotToEdit(bot);
    setIsBotModalOpen(true);
  };

  useEffect(() => {
    if (authState.isAuthenticated) {
      fetchBots();
    } else {
      setBots([]);
    }
  }, [authState.isAuthenticated]);

  return {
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
  };
}

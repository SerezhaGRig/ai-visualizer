import { useState, useEffect } from "react";
import { botService, type BotConfig, type BotDataSource, type HttpMethod } from "../api/bots.service";
import { ALL_HTTP_METHODS } from "../libs/constants";

export function useBotForm(botToEdit: BotConfig | null, isOpen: boolean, onSaved: () => void, onClose: () => void) {
  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [systemPrompt, setSystemPrompt] = useState("");
  const [capabilities, setCapabilities] = useState<string[]>([]);
  const [dataSources, setDataSources] = useState<BotDataSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    if (botToEdit) {
      setId(botToEdit.id);
      setName(botToEdit.name);
      setSystemPrompt(botToEdit.systemPrompt || "");
      setCapabilities(botToEdit.capabilities || []);
      setDataSources(
        (botToEdit.dataSources || []).map((ds) => ({
          ...JSON.parse(JSON.stringify(ds)),
          allowedMethods: ds.allowedMethods || ALL_HTTP_METHODS,
        }))
      );
    } else {
      setId("");
      setName("");
      setSystemPrompt("");
      setCapabilities([]);
      setDataSources([]);
    }
    setError("");
  }, [isOpen, botToEdit]);

  const handleAddDataSource = () => {
    setDataSources((prev) => [...prev, { id: "", baseUrl: "", allowedMethods: ["GET"] }]);
  };

  const handleRemoveDataSource = (index: number) => {
    setDataSources((prev) => prev.filter((_, i) => i !== index));
  };

  const handleDataSourceChange = <K extends keyof BotDataSource>(index: number, field: K, value: BotDataSource[K]) => {
    setDataSources((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], [field]: value };
      return updated;
    });
  };

  const handleApplyPreset = (index: number, methods: HttpMethod[]) => {
    setDataSources((prev) => {
      const updated = [...prev];
      updated[index] = { ...updated[index], allowedMethods: [...methods] };
      return updated;
    });
  };

  const handleToggleMethod = (index: number, method: HttpMethod) => {
    setDataSources((prev) => {
      const updated = [...prev];
      const current = updated[index].allowedMethods || ALL_HTTP_METHODS;
      const next = current.includes(method) ? current.filter((m) => m !== method) : [...current, method];
      updated[index] = { ...updated[index], allowedMethods: next };
      return updated;
    });
  };

  const handleAuthChange = (index: number, field: "type" | "token" | "headerName", val: string) => {
    setDataSources((prev) => {
      const updated = [...prev];
      const auth = updated[index].auth || { type: "bearer", token: "" };
      if (field === "type") auth.type = val as "bearer" | "api_key" | "basic";
      else if (field === "token") auth.token = val;
      else if (field === "headerName") auth.headerName = val;
      updated[index] = { ...updated[index], auth };
      return updated;
    });
  };

  const handleRemoveAuth = (index: number) => {
    setDataSources((prev) => {
      const updated = [...prev];
      delete updated[index].auth;
      return updated;
    });
  };

  const handleToggleCapability = (cap: string) => {
    setCapabilities((prev) => (prev.includes(cap) ? prev.filter((c) => c !== cap) : [...prev, cap]));
  };

  const handleSave = async () => {
    try {
      setLoading(true);
      setError("");
      for (const ds of dataSources) {
        if (!ds.id.trim()) throw new Error("A Data Source is missing an ID.");
        if (!ds.baseUrl.trim()) throw new Error(`Data Source "${ds.id}" is missing a Base URL.`);
        if (ds.auth && !ds.auth.token.trim()) throw new Error(`Data Source "${ds.id}" has authentication enabled but is missing a token.`);
        if (ds.allowedMethods && ds.allowedMethods.length === 0) throw new Error(`Data Source "${ds.id}" must have at least one allowed operation selected.`);
      }

      await botService.saveBot(id, {
        id,
        name,
        systemPrompt: systemPrompt.trim() || undefined,
        capabilities: capabilities.length > 0 ? capabilities : undefined,
        dataSources: dataSources.length > 0 ? dataSources : undefined,
      });
      onSaved();
      onClose();
    } catch (err: unknown) {
      if (err && typeof err === "object" && "response" in err) {
        const resp = (err as { response?: { data?: { error?: string } } }).response;
        setError(resp?.data?.error || "Failed to save bot.");
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to save bot.");
      }
    } finally {
      setLoading(false);
    }
  };

  return {
    id, setId, name, setName, systemPrompt, setSystemPrompt, capabilities, handleToggleCapability,
    dataSources, loading, error, handleAddDataSource, handleRemoveDataSource, handleDataSourceChange,
    handleApplyPreset, handleToggleMethod, handleAuthChange, handleRemoveAuth, handleSave,
  };
}

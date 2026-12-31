import React, { createContext, useContext, useState, useCallback, useMemo } from 'react';

interface AgentContextValue {
  capabilities: string[];
  setCapability: (name: string, enabled: boolean) => void;
}

const AgentContext = createContext<AgentContextValue | null>(null);

export function AgentProvider({ children }: { children: React.ReactNode }) {
  const [capabilities, setCapabilities] = useState<string[]>([]);

  const setCapability = useCallback((name: string, enabled: boolean) => {
    setCapabilities((prev) => {
      const exists = prev.includes(name);
      if (enabled && !exists) return [...prev, name];
      if (!enabled && exists) return prev.filter((c) => c !== name);
      return prev;
    });
  }, []);

  const value = useMemo(
    () => ({
      capabilities,
      setCapability,
    }),
    [capabilities, setCapability],
  );

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>;
}

export function useAgentConfig() {
  const context = useContext(AgentContext);
  if (!context) {
    throw new Error('useAgentConfig must be used within an AgentProvider');
  }
  return context;
}

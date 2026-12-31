import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useState } from 'react';
import Navbar from './components/Navbar';
import ProductListPage from './pages/ProductListPage';
import ProductDetailPage from './pages/ProductDetailPage';
import AboutPage from './pages/AboutPage';
import { AgentChat, AgentProvider } from '@sg-org/agent-chat';
import '@sg-org/agent-chat/styles.css';
import { Bot, X } from 'lucide-react';
import { ChatLauncherContext } from './chatLauncher';

const CHAT_SESSION_KEY = 'ai_visualizer_conversation_id';

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8080';
const WS_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:8080';
const HISTORY_API_URL = import.meta.env.VITE_HISTORY_API_URL || `${BACKEND_URL}/api/conversations`;
const VOICE_API_URL = import.meta.env.VITE_VOICE_API_URL || `${BACKEND_URL}/api/transcribe`;
const BOT_ID = import.meta.env.VITE_BOT_ID || 'default';

function generateSessionId(): string {
  const randomPart = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  return `session-${randomPart}`;
}

function getInitialConversationId(): string {
  try {
    const saved = localStorage.getItem(CHAT_SESSION_KEY);
    // Ignore legacy hardcoded 'default-session' so existing browsers start fresh
    if (saved && saved !== 'default-session') {
      return saved;
    }
  } catch (err: unknown) {
    console.warn('Could not read conversationId from localStorage:', err);
  }

  const newId = generateSessionId();
  try {
    localStorage.setItem(CHAT_SESSION_KEY, newId);
  } catch (err: unknown) {
    console.warn('Could not save conversationId to localStorage:', err);
  }
  return newId;
}

function App() {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string>(getInitialConversationId);

  const restartChat = () => {
    const newId = generateSessionId();
    try {
      localStorage.setItem(CHAT_SESSION_KEY, newId);
    } catch (err: unknown) {
      console.warn('Could not update conversationId in localStorage:', err);
    }
    setConversationId(newId);
  };

  return (
    <AgentProvider>
      <ChatLauncherContext.Provider value={{ isChatOpen, openChat: () => setIsChatOpen(true) }}>
      <BrowserRouter>
      <div className="min-h-screen page-ambient text-cream-50 font-sans relative overflow-x-hidden">
        <Navbar />
        <Routes>
          <Route path="/" element={<ProductListPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
          <Route path="/about" element={<AboutPage />} />
        </Routes>

        {/* Footer */}
        <footer className="border-t border-white/5 py-10 mt-10">
          <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-gold-400 to-gold-600 flex items-center justify-center">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              </div>
              <span className="font-display text-sm text-cream-200/60">
                Luxe Interiors
              </span>
            </div>
            <p className="text-xs text-cream-300/30">
              © 2026 Luxe Interiors. All rights reserved. Crafted with passion.
            </p>
          </div>
        </footer>

        {/* Agent Chat Widget Toggle & Container */}
        <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[999999] flex flex-col items-end gap-4">
          
          {/* Chat Window — full-screen sheet on mobile, floating panel from `sm` up */}
          <div className={`fixed inset-0 w-full h-dvh rounded-none border-0 sm:static sm:inset-auto sm:w-[420px] sm:h-[40rem] sm:max-h-[85vh] sm:rounded-2xl sm:border sm:border-white/10 shadow-2xl overflow-hidden bg-dark-800 flex-col animate-in fade-in slide-in-from-bottom-4 duration-300 ${isChatOpen ? 'flex' : 'hidden'}`}>
            <AgentChat 
              conversationId={conversationId}
              botId={BOT_ID}
              wsUrl={WS_URL}
              historyApiUrl={HISTORY_API_URL}
              voiceApiUrl={VOICE_API_URL}
              className="flex-1 border-none rounded-none" // Override some styles since we wrapped it
              enableDomObserver={true}
              enableBrowserAutomation={true}
              isVisible={isChatOpen}
              onVisibilityRequest={(visible: boolean) => setIsChatOpen(visible)}
              onRestart={restartChat}
              onClose={() => setIsChatOpen(false)}
            />
          </div>

          {/* Floating Action Button (Bot Icon) — hidden on mobile while open; header has a close button */}
          <button
            onClick={() => setIsChatOpen(!isChatOpen)}
            aria-label={isChatOpen ? 'Close chat' : 'Open AI chat assistant'}
            className={`w-14 h-14 rounded-full shadow-lg items-center justify-center transition-all duration-300 ${
              isChatOpen 
                ? 'hidden sm:flex bg-dark-700 text-slate-300 hover:bg-dark-600' 
                : 'flex bg-blue-600 text-white hover:bg-blue-500 hover:scale-105 hover:shadow-blue-500/25'
            }`}
          >
            {isChatOpen ? (
              <X size={24} strokeWidth={2.5} />
            ) : (
              <Bot size={28} strokeWidth={2} />
            )}
          </button>
        </div>
      </div>
      </BrowserRouter>
      </ChatLauncherContext.Provider>
    </AgentProvider>
  );
}

export default App;

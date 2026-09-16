import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { useState } from 'react';
import Navbar from './components/Navbar';
import ProductListPage from './pages/ProductListPage';
import ProductDetailPage from './pages/ProductDetailPage';
import { AgentChat } from '@your-org/agent-chat';
import '@your-org/agent-chat/styles.css';

function App() {
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [conversationId, setConversationId] = useState('default-session');

  const restartChat = () => {
    setConversationId(`session-${Date.now()}`);
  };

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-dark-900 text-cream-50 font-sans relative">
        <Navbar />
        <Routes>
          <Route path="/" element={<ProductListPage />} />
          <Route path="/product/:id" element={<ProductDetailPage />} />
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
        <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-4">
          
          {/* Chat Window */}
          {/* Chat Window */}
          <div className={`w-96 h-[32rem] shadow-2xl rounded-2xl overflow-hidden border border-white/10 bg-dark-800 flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-300 ${isChatOpen ? 'flex' : 'hidden'}`}>
            <AgentChat 
              conversationId={conversationId}
              wsUrl="ws://localhost:8080"
              historyApiUrl="http://localhost:8080/api/conversations"
              className="flex-1 border-none rounded-none" // Override some styles since we wrapped it
              enableDomObserver={true}
              onVisibilityRequest={(visible) => setIsChatOpen(visible)}
              onRestart={restartChat}
              onClose={() => setIsChatOpen(false)}
            />
          </div>

          {/* Floating Action Button (Bot Icon) */}
          <button
            onClick={() => setIsChatOpen(!isChatOpen)}
            className={`w-14 h-14 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 ${
              isChatOpen 
                ? 'bg-dark-700 text-slate-300 hover:bg-dark-600' 
                : 'bg-blue-600 text-white hover:bg-blue-500 hover:scale-105 hover:shadow-blue-500/25'
            }`}
          >
            {isChatOpen ? (
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            ) : (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1.27A7 7 0 0 1 7.27 19H6a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;

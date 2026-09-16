import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProductListPage from './pages/ProductListPage';
import ProductDetailPage from './pages/ProductDetailPage';
import { AgentChat } from '@your-org/agent-chat';
import '@your-org/agent-chat/styles.css';

function App() {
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

        {/* Agent Chat Widget */}
        <div className="fixed bottom-6 right-6 z-50 w-96 h-[32rem] shadow-2xl rounded-2xl overflow-hidden border border-white/10 bg-dark-800 flex flex-col">
          <AgentChat 
            conversationId="default-session"
            wsUrl="ws://localhost:8080"
            historyApiUrl="http://localhost:8080/api/conversations"
            className="flex-1"
            onBrowserActionsReceived={async (actions) => {
              console.log("Executing browser actions:", actions);

              for (const action of actions) {
                try {
                  if (action.action === "navigate" && action.url) {
                    window.open(action.url, "_blank");
                  } 
                  else if (action.action === "scroll") {
                    const direction = action.direction === "up" ? -1 : 1;
                    const amount = action.amount || window.innerHeight / 2;
                    window.scrollBy({ top: direction * amount, behavior: "smooth" });
                  } 
                  else if (action.action === "wait") {
                    const delay = action.timeout_ms || 1000;
                    console.log(`Waiting for ${delay}ms...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                  }
                  else if (action.selector) {
                    // Actions requiring a DOM element
                    const el = document.querySelector(action.selector) as HTMLElement | HTMLInputElement;
                    if (!el) {
                      console.warn(`Element not found for ${action.action}:`, action.selector);
                      continue;
                    }

                    if (action.action === "click") {
                      el.click();
                    } 
                    else if (action.action === "fill" && action.text !== undefined) {
                      if ('value' in el) {
                        (el as HTMLInputElement).value = action.text;
                        el.dispatchEvent(new Event('input', { bubbles: true }));
                        el.dispatchEvent(new Event('change', { bubbles: true }));
                      }
                    } 
                    else if (action.action === "select" && action.value !== undefined) {
                      if ('value' in el) {
                        (el as HTMLSelectElement).value = action.value;
                        el.dispatchEvent(new Event('change', { bubbles: true }));
                      }
                    } 
                    else if (action.action === "check") {
                      if ('checked' in el && el.type === "checkbox") {
                        (el as HTMLInputElement).checked = true;
                        el.dispatchEvent(new Event('change', { bubbles: true }));
                      }
                    } 
                    else if (action.action === "uncheck") {
                      if ('checked' in el && el.type === "checkbox") {
                        (el as HTMLInputElement).checked = false;
                        el.dispatchEvent(new Event('change', { bubbles: true }));
                      }
                    } 
                    else if (action.action === "press_key" && action.key) {
                      el.dispatchEvent(new KeyboardEvent('keydown', { key: action.key, bubbles: true }));
                      el.dispatchEvent(new KeyboardEvent('keyup', { key: action.key, bubbles: true }));
                    }
                  }
                } catch (err) {
                  console.error(`Failed to execute action ${action.action}:`, err);
                }
              }
            }}
          />
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;

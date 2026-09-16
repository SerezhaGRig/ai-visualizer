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
            {/* Custom Header for close button */}
            <div className="flex justify-between items-center px-4 py-2 bg-dark-900 border-b border-white/5">
              <span className="text-sm font-semibold text-slate-200">AI Assistant</span>
              <div className="flex items-center gap-1">
                <button 
                  onClick={restartChat}
                  title="Restart Chat"
                  className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                    <path d="M3 3v5h5" />
                  </svg>
                </button>
                <button 
                  onClick={() => setIsChatOpen(false)}
                  title="Close Chat"
                  className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="18" y1="6" x2="6" y2="18"></line>
                    <line x1="6" y1="6" x2="18" y2="18"></line>
                  </svg>
                </button>
              </div>
            </div>

            <AgentChat 
              conversationId={conversationId}
              wsUrl="ws://localhost:8080"
              historyApiUrl="http://localhost:8080/api/conversations"
              className="flex-1 border-none rounded-none" // Override some styles since we wrapped it
              enableDomObserver={true}              onBrowserActionsReceived={async (actions, message, sendResult) => {
                console.log("Executing browser actions:", actions);
                
                const isOnlyObservation = actions.every(a => a.action === "explore_dom" || a.action === "take_screenshot");
                
                if (!isOnlyObservation) {
                  setIsChatOpen(false); // Close chat while executing actions
                }
                
                const results = [];

                for (const action of actions) {
                  try {
                    if (action.action === "explore_dom") {
                      // Narrow search if a selector is provided
                      const rootElement = action.selector ? document.querySelector(action.selector) : document;
                      if (!rootElement) {
                        results.push({ action: "explore_dom", status: "error", message: `Selector ${action.selector} not found.` });
                        continue;
                      }
                      
                      // Grab basic DOM structure (just headings, buttons, and links for simplicity)
                      const interactiveEls = Array.from(rootElement.querySelectorAll('button, a, input, h1, h2, h3'))
                        .map((el, index) => {
                          // Inject a unique data attribute so the LLM has a reliable CSS selector to use
                          const aiId = `ai-${index}`;
                          el.setAttribute('data-ai-id', aiId);

                          const value = (el as HTMLInputElement).value;
                          const text = el.textContent?.trim() || value || el.getAttribute('placeholder') || el.getAttribute('aria-label') || el.getAttribute('name') || '';
                          
                          return {
                            tag: el.tagName.toLowerCase(),
                            text: text.substring(0, 100), // truncate long text
                            selector: `[data-ai-id="${aiId}"]` // Provide the exact selector for the LLM
                          };
                        })
                        .filter(el => el.text) // drop elements that are completely empty
                        .slice(0, 50); // limit to 50 elements to avoid LLM context limits and hiccups
                  
                      results.push({ action: "explore_dom", result: interactiveEls });
                      continue;
                    }
                    else if (action.action === "take_screenshot") {
                      results.push({ action: "take_screenshot", result: "Screenshot captured natively." });
                      continue;
                    }
                    else if (action.action === "navigate" && action.url) {
                      window.open(action.url, "_blank");
                      results.push({ action: "navigate", status: "success" });
                    } 
                    else if (action.action === "scroll") {
                      const direction = action.direction === "up" ? -1 : 1;
                      const amount = action.amount || window.innerHeight / 2;
                      window.scrollBy({ top: direction * amount, behavior: "smooth" });
                      results.push({ action: "scroll", status: "success" });
                    } 
                    else if (action.action === "wait") {
                      const delay = action.timeout_ms || 1000;
                      console.log(`Waiting for ${delay}ms...`);
                      await new Promise(resolve => setTimeout(resolve, delay));
                      results.push({ action: "wait", status: "success" });
                    }
                    else if (action.selector) {
                      // Actions requiring a DOM element
                      const el = document.querySelector(action.selector) as HTMLElement | HTMLInputElement;
                      if (!el) {
                         results.push({ action: action.action, status: "error", message: `Element not found: ${action.selector}` });
                        continue;
                      }

                      // Visually highlight and scroll to the element so the user can see the interaction
                      el.scrollIntoView({ behavior: "smooth", block: "center" });
                      const originalOutline = el.style.outline;
                      const originalTransition = el.style.transition;
                      
                      el.style.transition = "outline 0.2s ease-in-out";
                      el.style.outline = "4px solid #3b82f6"; // Blue highlight
                      
                      // Wait a moment so the user can see what the AI is targeting
                      await new Promise(r => setTimeout(r, 800));
                      
                      el.style.outline = originalOutline;
                      el.style.transition = originalTransition;

                      if (action.action === "click") {
                        const currentEl = (document.querySelector(action.selector) as any) || el;
                        
                        // React 17+ attaches events at the root, and sometimes programmatic clicks 
                        // on synthetic event handlers fail for hidden/collapsed elements. We hack into the React props to fire it directly.
                        const reactPropsKey = Object.keys(currentEl).find(key => key.startsWith('__reactProps$'));
                        if (reactPropsKey && currentEl[reactPropsKey] && typeof currentEl[reactPropsKey].onClick === 'function') {
                          currentEl[reactPropsKey].onClick({
                            bubbles: true,
                            cancelable: true,
                            button: 0,
                            defaultPrevented: false,
                            isDefaultPrevented: () => false,
                            ctrlKey: false,
                            metaKey: false,
                            altKey: false,
                            shiftKey: false,
                            preventDefault: () => {},
                            stopPropagation: () => {},
                            target: currentEl,
                            currentTarget: currentEl
                          });
                        } else {
                          // Fallback to standard DOM events
                          currentEl.dispatchEvent(new MouseEvent('click', { view: window, bubbles: true, cancelable: true, buttons: 1 }));
                          currentEl.click();
                        }
                        
                        results.push({ action: "click", status: "success" });
                      } 
                      else if (action.action === "fill" && action.text !== undefined) {
                        if ('value' in el) {
                          // React swallows direct assignments to value, so we must call the native setter
                          const nativeInputValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
                          nativeInputValueSetter?.call(el, action.text);
                          el.dispatchEvent(new Event('input', { bubbles: true }));
                          el.dispatchEvent(new Event('change', { bubbles: true }));
                          results.push({ action: "fill", status: "success" });
                        }
                      } 
                      else if (action.action === "select" && action.value !== undefined) {
                        if ('value' in el) {
                          (el as HTMLSelectElement).value = action.value;
                          el.dispatchEvent(new Event('change', { bubbles: true }));
                          results.push({ action: "select", status: "success" });
                        }
                      } 
                      else if (action.action === "check") {
                        if ('checked' in el && el.type === "checkbox") {
                          (el as HTMLInputElement).checked = true;
                          el.dispatchEvent(new Event('change', { bubbles: true }));
                          results.push({ action: "check", status: "success" });
                        }
                      } 
                      else if (action.action === "uncheck") {
                        if ('checked' in el && el.type === "checkbox") {
                          (el as HTMLInputElement).checked = false;
                          el.dispatchEvent(new Event('change', { bubbles: true }));
                          results.push({ action: "uncheck", status: "success" });
                        }
                      } 
                      else if (action.action === "press_key" && action.key) {
                        el.dispatchEvent(new KeyboardEvent('keydown', { key: action.key, bubbles: true }));
                        el.dispatchEvent(new KeyboardEvent('keyup', { key: action.key, bubbles: true }));
                        results.push({ action: "press_key", status: "success" });
                      }
                    }
                  } catch (err: any) {
                    console.error(`Failed to execute action ${action.action}:`, err);
                    results.push({ action: action.action, status: "error", message: err.message });
                  }
                }

                if (isOnlyObservation) {
                  // Instant response under the hood without visually closing chat
                  sendResult(results);
                } else {
                  setTimeout(() => {
                    setIsChatOpen(true); // Reopen chat after completion
                    // CRITICAL: Send the results back to the backend so it can resume!
                    sendResult(results);
                  }, 2000);
                }
              }}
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

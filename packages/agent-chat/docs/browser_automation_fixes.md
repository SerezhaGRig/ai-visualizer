# Browser Automation Fixes

This document outlines the major bug fixes implemented to stabilize the frontend-backend browser automation loop. 

## 1. Simulated Clicks Not Triggering React State (`#toggle-filters`)
**Issue:** The AI was dispatching clicks to frontend UI elements (like the `#toggle-filters` button), but the UI state wasn't updating.
**Cause:** Modern React applications and complex frontend frameworks often ignore simple `.click()` calls or basic `MouseEvent` dispatches, as they rely on a sequence of pointer events for touch and drag compatibility.
**Fix:** In `VisualEffects.ts` (`triggerClick`), we overhauled the simulated click to dispatch a full, standard user interaction sequence:
1. `pointerdown`
2. `mousedown`
3. `pointerup`
4. `mouseup`
5. `click`
This ensures React's synthetic event system properly registers the interaction and updates state.

## 2. Duplicate Action Execution (React Strict Mode Bug)
**Issue:** Approving a browser action resulted in the action executing twice, sending two `action.result` payloads to the backend, causing the AI to branch into two separate streams of thought (resulting in duplicate confirmation cards like `Type 'office'` and `Type 'Office'`).
**Cause:** In React 18+ development mode (Strict Mode), state updater callbacks (e.g., `setMessages((prev) => {...})`) are executed twice to detect hidden side effects. We had accidentally placed our action execution trigger (`setTimeout(() => maybeTriggerBrowserActions(...))`) *inside* the state updater callback.
**Fix:** In `useMessageHandlers.ts`, we moved the side effect outside of the state updater entirely. We utilized a `useRef` to maintain access to the current message state and triggered the actions sequentially after state mutations resolved.

## 3. Stale DOM State Race Condition (Looping Actions)
**Issue:** The AI would successfully click a button, but immediately propose clicking the exact same button again, acting as if the UI never changed.
**Cause:** A severe race condition. When the frontend finished executing an action, it sent the `action.result` websocket event to the backend. The backend immediately woke up the AI. However, the frontend's `MutationObserver` (which scans the DOM for changes) was debounced by 1,000ms. By the time the AI woke up and looked at the DOM state, the frontend hadn't sent the updated HTML yet, so the AI saw the old UI.
**Fix:** In `AgentChat.tsx`, we explicitly forced a synchronous DOM scrape (`sendPageObservation(driver.exploreDom())`) *immediately before* sending the `action.result`. Because WebSockets guarantee packet ordering, this guarantees the backend processes the new UI state right before it resumes the AI.

## 4. Frontend Silent Crashes
**Issue:** If the browser automation encountered a fatal error during execution, the frontend would fail silently, permanently halting the AI's execution pipeline.
**Fix:** In `AgentChat.tsx`, we wrapped `handleBrowserActions` in a robust `try/catch` block, ensuring that any unhandled exceptions are cleanly reported back to the backend as `{ status: 'error', message: ... }` so the AI can gracefully recover or inform the user.

## 5. Batched Action Sequences Failing (Hidden Elements)
**Issue:** The LLM was instructed to batch actions together (e.g., "Click Toggle Filters", then "Click Office Filter"). However, on the first step, the LLM didn't know the exact selector for "Office" because the dropdown was hidden and omitted from the DOM observation. If the LLM guessed the selector, the frontend would instantly fail on the second action because the animation hadn't finished making the element visible yet.
**Fix:** We made two critical improvements:
1. **Hidden Element Awareness:** `exploreDom` now includes hidden interactive elements in the payload sent to the LLM, but appends `(visually hidden)` to their text. This allows the LLM to know the elements exist and discover their exact `[data-ai-id]` selectors *before* opening the dropdowns.
2. **Action Polling:** `ActionRunner.ts` no longer fails instantly if an element is hidden. Instead, it enters a polling loop (waiting up to 1.5 seconds) for the element to appear and become visible. This guarantees that sequential batched actions (like clicking a toggle, waiting for the animation, and then clicking an item inside it) execute flawlessly in a single step.

## 6. UI Render Race Condition (Scraping Stale DOM)
**Issue:** If an action triggered a React render cycle (e.g., clicking a filter which re-renders the list of interior cards), the AI would sometimes fail on the immediately following request because it thought the new cards didn't exist.
**Cause:** We were forcing a synchronous `exploreDom()` scrape immediately after the click action completed. React hadn't finished rendering the new cards to the screen yet, so the AI scraped the old stale DOM state.
**Fix:** In `AgentChat.tsx`, we added a deliberate `await new Promise(r => setTimeout(r, 600))` pause *after* interactions execute, giving React and CSS transitions sufficient time to finish rendering before we scrape the DOM.

## 7. DOM Observation Limit Swallowing Visible Elements
**Issue:** The AI would occasionally fail to see any interior cards at all, permanently freezing because it didn't know how to interact with the page.
**Cause:** Our `exploreDom` script bounds the DOM payload to a maximum of 50 interactive elements to prevent LLM context overload. When we enabled the discovery of hidden elements, hidden UI elements (like mobile sidebars or SVG templates) naturally appear at the top of the HTML tree, instantly consuming all 50 slots and completely overwriting the actual visible page content.
**Fix:** In `DomObserver.ts`, we introduced a `.sort()` operation before the 50-element `.slice()`. This strictly forces all `(visually hidden)` elements to the bottom of the array, ensuring the AI always prioritizes parsing the actual visible elements on the screen first.

## 8. Backend Server Hardening & "Agent is Typing" Freezes
**Issue:** Earlier backend iterations could get stuck in "Agent is typing..." when an LLM returned structured content-block lists instead of plain strings, emitted tool calls with empty arguments, or hallucinated direct tool names at the Supervisor layer.
**Fix (preserved in the Python FastAPI + LangGraph backend under `backend/app/chatbot/`):**
1. **Content-Block Normalization & Fallbacks:** `extract_text()` in `state.py` safely normalizes both plain strings and multimodal content-block lists, and `response_builder.py` emits a clear fallback reply so the typing indicator always resolves cleanly.
2. **Empty-Response & Empty-Arg Retries:** `browser_agent.py` intercepts empty responses or empty tool arguments, injects a corrective `SystemMessage` or `ToolMessage` (including blocking `interact_with_page` if `observe_page` has not yet populated the DOM state), and retries automatically.
3. **Supervisor Routing Resilience:** `supervisor.py` routes any browser-related or external-API tool call cleanly via LangGraph `Command(goto=...)` and retries up to 3 times on blank outputs.

# AI Visualizer Frontend — Luxe Interiors Showcase

Interactive interior-design storefront (*Luxe Interiors*) built with **React 19**, **TypeScript**, **Vite**, and **Tailwind CSS v4**, showcasing live on-screen AI browsing assistance via `@sg-org/agent-chat` and `@sg-org/dom-driver`.

---

## Features

- **Curated Catalog & Filtering:** Filter designs by room category, design style, price range, search query, and sort order, plus rich product detail pages and an About page.
- **Embedded Human-in-the-Loop AI Assistant:** Floating panel (and full-screen mobile sheet) connected over WebSockets to the Python FastAPI + LangGraph backend.
- **Live Visual DOM Execution:** Watch the animated AI cursor scroll to elements, highlight them, request user approval on **Approve / Cancel** cards, and verify UI updates.
- **Voice Dictation:** Built-in microphone recording with real-time `VoiceVisualizer` waveform streaming audio to `POST /api/transcribe`.

---

## Getting Started

### 1. Build Workspace Packages & Install Dependencies

```bash
# From repo root: build dom-driver & agent-chat first
cd packages/dom-driver && npm install && npm run build
cd ../agent-chat && npm install && npm run build

# Install frontend dependencies
cd ../../frontend
npm install
```

### 2. Environment Variables (Optional)

Copy `.env.example` to `.env` if you want to override defaults:

```env
VITE_BACKEND_URL=http://localhost:8080
VITE_WS_URL=ws://localhost:8080
VITE_HISTORY_API_URL=http://localhost:8080/api/conversations
VITE_VOICE_API_URL=http://localhost:8080/api/transcribe
VITE_BOT_ID=default
```

### 3. Run Development Server

```bash
npm run dev
```

*(Note: `npm run dev` automatically rebuilds `packages/dom-driver` and `packages/agent-chat` before starting Vite on `http://localhost:5173`.)*

---

## Scripts

- `npm run dev` — Builds workspace packages and starts Vite HMR server.
- `npm run build` — Runs TypeScript project build (`tsc -b`) and bundles production assets to `dist/`.
- `npm run typecheck` — Type-checks without emitting bundles.
- `npm run lint` — Lints source files with `oxlint`.
- `npm run preview` — Previews the production `dist/` bundle locally.

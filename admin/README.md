# AI Visualizer — Admin Panel

Administrative console for the AI Visualizer platform, allowing authorized operators to create, edit, and delete multi-agent **Bot Configurations** (`/api/bots`) on the Python FastAPI backend — including custom system prompts, browser automation capabilities, and external REST/OpenAPI data sources with granular HTTP method permissions.

---

## Tech Stack

- **Framework:** React 19 + TypeScript + Vite
- **Styling:** Tailwind CSS v4 + Radix UI Dialog primitives
- **Icons:** Lucide React
- **HTTP Client:** Axios with Bearer token request interceptor

---

## Getting Started

### 1. Install Dependencies

```bash
cd admin
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` (defaults to `http://localhost:8080/api`):

```bash
cp .env.example .env
```

```env
VITE_API_BASE_URL=http://localhost:8080/api
```

### 3. Start Development Server

```bash
npm run dev
```

---

## Authentication & Security

Mutating and listing bot endpoints on the FastAPI backend (`GET /api/bots`, `POST /api/bots/{id}`, `DELETE /api/bots/{id}`) require `Authorization: Bearer <BOT_CONFIG_ADMIN_TOKEN>`.

1. Open the Admin UI in your browser.
2. Open the **Authentication** dialog and enter the `BOT_CONFIG_ADMIN_TOKEN` configured in `backend/.env`.
3. Click **Save** — the token is stored in `localStorage` (`adminToken`) and automatically attached by `src/api/apiClient.ts`.

---

## Project Structure

- `src/api/apiClient.ts` — Axios client & Bearer token interceptor.
- `src/api/bots.service.ts` — Typed CRUD wrapper for `/api/bots`.
- `src/components/bot/` — Bot cards, creation/editing modal, OpenAPI data-source editor, and allowed HTTP method controls.
- `src/contexts/AuthContext.tsx` — Admin token state provider.
- `src/hooks/` — `useBots` and `useBotForm` state hooks.
- `src/libs/` — Shared constants and Tailwind class helpers (`utils.ts`).

---

## Scripts

- `npm run dev` — Starts Vite dev server.
- `npm run build` — Runs `tsc -b && vite build` into `dist/`.
- `npm run lint` — Runs `oxlint`.
- `npm run preview` — Previews the production build locally.

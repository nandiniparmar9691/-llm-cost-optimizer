# LLM Cost Optimizer

LLM Cost Optimizer is a free web application for developers, startups and engineering teams. It helps users understand how much they spend on AI APIs and find ways to reduce their monthly costs.

Users will be able to compare different AI models, check their prices and find cheaper options for their workloads.

The project is being built for Meterline.

## Current Progress

**Day 1:** The landing page is completed. It includes the Navbar, Hero, Features, Cost Preview, How It Works, About and Footer sections.

**Day 2:** The workload input form is completed. Users can add or remove multiple workloads, pick from 6 AI providers (with 3 models each), validate inputs, and keep their form data saved in browser LocalStorage.

**Day 3:** The deterministic cost calculation engine is completed. It calculates current monthly spend, model downgrades, prompt caching, 24-hour batch pricing, model routing, and Meterline's 20% committed capacity discount without double-counting, backed by 10 automated unit tests.

**Day 4:** Plain-English AI Intake (backend Express API + schema validation + frontend review/fallback UI) and the Results Dashboard (summary cards, 3 visual charts, per-workload breakdowns, Top 3 model comparisons, and high/low-savings rules) are completed.

**Day 5:** Supabase PostgreSQL lead capture (`POST /api/leads` + RLS schema), responsive Lead Capture & Price-Drop Alert forms, Resend confirmation emails, IP rate limiting, and a persistent `$5/day` Gemini spending cap are completed.

**Day 6:** Privacy-safe shareable public reports (`/reports/:slug` backed by `public.reports`), dynamic `1200×630` Open Graph PNG images (`/api/reports/:slug/og.png`), crawler-compatible OG/Twitter metadata injection, Resend report-link coordination, SQL migration fix for `reserve_gemini_budget` (`42702`), and final verification checks are completed.

Next step:

- Run `backend/supabase/migrations/20261220_fix_reports_and_budget.sql` in Supabase SQL Editor and verify a custom sender domain in Resend before public deployment.

## Screenshots

Screenshots will be added after the main features and final UI are completed.

## Demo Video

Demo video will be added after the project is completed.

## Live Website

Deployment link will be added after deployment.

## Technologies Used

**Frontend:**
- React.js
- TypeScript
- Vite
- Tailwind CSS
- shadcn/ui
- Radix UI
- Lucide React

**Backend:**
- Node.js
- Express.js
- TypeScript

**Database:**
- Supabase PostgreSQL (`leads`, `llm_daily_usage`, and `reports` tables with Row Level Security)

**Email & Abuse Protection:**
- Resend transactional email API (`POST /api/leads`)
- IP-based rate limiting and persistent `$5/day` Gemini spending cap

## How to Run the Project

### Requirements

- Node.js 20 or above
- npm
- VS Code (recommended)

### 1. Run the Frontend

Open the terminal and run:

```bash
cd frontend
npm install
npm run dev
```

The frontend will start on the local development server. Open the URL shown in your terminal.

### 2. Run the Backend

Open another terminal and run:

```bash
cd backend
npm install
npm run dev
```

Backend APIs and database connection will be added as development continues.

### 3. Check the Frontend Build

```bash
cd frontend
npx tsc -b
npm run lint
npm run build
```

## Environment Variables

Backend environment variables are stored in `backend/.env` (never committed to Git). See `backend/.env.example` for all placeholders:

- `GEMINI_API_KEY`, `GEMINI_MODEL`, `LLM_DAILY_BUDGET_USD` (default `5`)
- `SUPABASE_URL`, `SUPABASE_SECRET_KEY`
- `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- `FRONTEND_ORIGIN`, `BACKEND_PUBLIC_URL`, `TRUST_PROXY`
- `LEADS_RATE_LIMIT_MAX` (`10` / 15 min), `INTAKE_RATE_LIMIT_MAX` (`20` / 15 min)
- `OPENROUTER_MODELS_URL`, `PRICING_CACHE_TTL_MS`

Never put secret API keys in frontend code or upload `.env` files to GitHub.

### Database Setup (Supabase)

Run `backend/supabase/schema.sql` in your Supabase SQL Editor (or run `backend/supabase/migrations/20261220_fix_reports_and_budget.sql` if `leads` and `llm_daily_usage` already exist) to create `public.leads`, `public.llm_daily_usage`, and `public.reports` with RLS enabled, qualified `reserve_gemini_budget` / `finalize_gemini_usage` functions, and PostgREST schema reload.

## Deployment (Vercel + Render / Railway Ready)

- **Frontend (Vercel):** Root directory `frontend/`, framework `Vite`, build command `npm run build`, output directory `dist`. [frontend/vercel.json](frontend/vercel.json) rewrites SPA routes (`/calculator`, `/results`, `/reports/:slug`) to `/index.html`. Set `VITE_API_BASE_URL` to your deployed backend URL (e.g. Railway or Render, see `frontend/.env.example`) and redeploy so Vite bundles it.
- **Backend (Render or Railway / Node 22+):** Root directory `backend/`, build command `npm install && npm run typecheck`, start command `npm start` (`node --experimental-strip-types src/index.ts`). Set `NODE_ENV=production`, `TRUST_PROXY=1`, `FRONTEND_ORIGIN` (your Vercel URL, no trailing `/`), `BACKEND_PUBLIC_URL` (your backend URL), and all API/database keys in environment Variables.
- **Single-Service Express Option (Render / Railway):** You can also serve built `frontend/dist` directly through `backend/src/index.ts` (`/` + `/calculator` + `/results` + `/reports/:slug` OG meta injection).
- **Social Crawler Note:** Because Vercel serves static SPA files to `/reports/:slug`, dynamic Open Graph / Twitter `<meta>` tags are served on the Express backend (`BACKEND_PUBLIC_URL/reports/:slug` or `BACKEND_PUBLIC_URL/api/reports/:slug/og.png`).

## Engineering Decisions

Key architectural decisions, trade-offs, and audit status are documented in [ARCHITECTURE.md](ARCHITECTURE.md), [RETRO.md](RETRO.md), and [FINAL_AUDIT.md](FINAL_AUDIT.md).
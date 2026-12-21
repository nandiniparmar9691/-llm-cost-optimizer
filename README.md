# LLM Cost Optimizer (Meterline)

**LLM Cost Optimizer** is a free, no-login web application built for **Meterline** that helps developers, startups, and engineering teams measure monthly AI API spending and uncover deterministic savings across six major LLM providers.

Instead of relying on rough guesses or AI-invented math, every cost breakdown runs deterministically in TypeScript across model downgrades, prompt caching, 24-hour batch pricing, model routing, and Meterline's 20% committed-capacity discount without double-counting savings.

---

## Live Demo

- **Frontend (Vercel):** [https://llm-cost-optimizer-mauve.vercel.app/](https://llm-cost-optimizer-mauve.vercel.app/)
- **Backend API (Render):** [https://llm-cost-optimizer-c25r.onrender.com](https://llm-cost-optimizer-c25r.onrender.com)

Open the Vercel link above to describe your workloads in plain English (or enter them manually), compare the top three suitable models per task, generate a shareable public optimization report, or save results via email. *(Note: On Render's free tier, the very first API request after idle periods may take 15–30 seconds while the server wakes up.)*

---

## Project Screenshots

Real full-page screenshots captured from the deployed Vercel application ([https://llm-cost-optimizer-mauve.vercel.app/](https://llm-cost-optimizer-mauve.vercel.app/)) matching the 4 pages in `frontend/src/pages/`:

### 1. Home Page (`Home.tsx` — `/`)

Landing page featuring the hero overview, illustrative cost snapshot preview, optimization capabilities, four-step workflow, and supported provider categories.

![Home Page](docs/screenshots/landing-page.jpg)

### 2. Calculator Page (`Calculator.tsx` — `/calculator`)

Covers both the optional Plain-English AI Intake parser and the multi-workload manual calculator form across 6 providers, quality requirements, repeated prefix sharing, and 24-hour batch eligibility.

![Calculator Page](docs/screenshots/calculator.jpg)

### 3. Results Page (`Results.tsx` — `/results`)

Deterministic dashboard displaying the Shareable Public Report Link bar, 5 spend/savings summary cards, High-Impact Meterline callout, Lead Capture form, 3 visual charts, per-workload sequential optimization breakdowns, and Top 3 model comparisons.

![Results Page](docs/screenshots/results-dashboard.jpg)

### 4. Public Report Page (`PublicReport.tsx` — `/reports/:slug`)

Privacy-safe shared report page opened via the shareable report link without login or private lead data (displays summary metrics, charts, and per-workload model breakdowns).

![Public Report Page](docs/screenshots/public-report.jpg)

---

## Problem Statement

Engineering teams running production LLM workloads often overpay because:
- All traffic is routed to expensive flagship frontier models even for classification, extraction, or routine chat.
- Provider prompt caching and asynchronous 24-hour Batch API discounts are skipped or misunderstood.
- Naive calculators stack incompatible discounts twice on the same tokens or invent savings for unsupported provider features.
- Comparing 18 models across 6 providers manually takes hours and goes stale whenever provider token pricing changes.

---

## Key Features

- **Landing Page & Sample Preview (`/`):** Clean Meterline overview with clearly labeled illustrative sample numbers in the preview card.
- **Multi-Workload Calculator (`/calculator`):** Add, edit, remove, and reset multiple AI workloads across **6 providers × 3 model tiers** (`OpenAI`, `Anthropic`, `Google Gemini`, `Mistral`, `DeepSeek`, and `Hosted Open-Weight` via Groq/Together), 6 task types, 3 quality requirements, repeated prefix %, and 24-hour batch %, persisted automatically in `localStorage`.
- **Plain-English AI Intake (`POST /api/intake/parse`):** Optional Gemini-powered parser (`gemini-3.5-flash-lite`) that extracts structured workload fields from natural language, clearly flags `AI inferred` vs. `Missing` fields for user review, and falls back smoothly to the manual form if AI is unavailable or the daily budget cap is reached.
- **Dynamic Hybrid Pricing (`GET /api/pricing`):** Backend syncs live input/output token prices from the OpenRouter API (`1`-hour memory cache), merges them with manually verified quality tiers, task suitability, caching rates, batch rates, and official pricing URLs, and falls back cleanly when OpenRouter is unreachable.
- **Deterministic 6-Step Cost Engine (`frontend/src/lib/costEngine.ts`):** Calculates savings strictly without double-counting and marks unsupported provider features as `unavailable` (`$0.00`).
- **Results Dashboard (`/results`):** Displays 5 overall spend/savings cards, 3 visual charts (`Current vs Optimized Spend`, `Savings by Method`, and `Cost Between Workloads`), per-workload breakdowns, Top 3 task- and quality-filtered model comparisons, a prominent Meterline CTA when savings exceed `$1,000/mo`, and an honest efficiency notice + price-drop alert signup when savings are below `$50/mo`.
- **Lead Capture & Confirmation Emails (`POST /api/leads`):** Validates email plus optional company name, role, and spend band, stores leads privately in Supabase, and sends confirmation emails via Resend containing the saved shareable report link.
- **Privacy-Safe Shareable Public Reports (`/reports/:slug`):** Generates unique public URLs stored in `public.reports` (never exposing email, company name, role, or lead details), renders dynamic `1200×630` Open Graph PNG images (`/api/reports/:slug/og.png`), and serves crawler-compatible `og:*` and `twitter:*` metadata tags.

---

## How It Works

1. **Describe or Enter Workloads:** Paste plain-English usage into AI Intake (`POST /api/intake/parse`) or fill out the manual workload form on `/calculator`.
2. **Fetch Live Hybrid Pricing:** Frontend loads live rates from `GET /api/pricing` (keeping a verified offline snapshot in `localStorage` as backup).
3. **Run Deterministic 6-Step Savings Math:** For each workload, the cost engine evaluates optimizations in sequence:
   1. Current model list-price spend
   2. Quality-gated model downgrade (never dropping *Must Stay Frontier* below flagship)
   3. Prompt caching on repeated input prefix tokens (only where officially supported)
   4. 24-hour Batch API discounts on deferrable uncached input + output tokens
   5. Conservative model routing of simple traffic to suitable smaller models
   6. Meterline's flat **20%** committed-capacity discount strictly on remaining standard list-price tokens
4. **Save & Share Results:** `/results` saves a privacy-safe report snapshot via `POST /api/reports` to generate `/reports/:slug` with dynamic Open Graph metadata and optional email delivery via `POST /api/leads`.

---

## Tech Stack

**Frontend (`frontend/`)**
- React `19`, TypeScript, Vite `8`
- Tailwind CSS v4, shadcn/ui, Radix UI, Lucide React

**Backend (`backend/`)**
- Node.js `>=22.6.0` (native TypeScript execution via `--experimental-strip-types`)
- Express `5`, TypeScript, `cors`, `dotenv`

**Database & External APIs**
- Supabase PostgreSQL (`@supabase/supabase-js` with Row Level Security & PL/pgSQL RPCs)
- OpenRouter API (dynamic token pricing)
- Google Gemini REST API (`v1beta` plain-English structured extraction)
- Resend API (transactional confirmation emails)
- GitHub Actions CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))

---

## Project Folder Structure

```text
llm-cost-optimizer/
├── .github/workflows/ci.yml        # CI checks for frontend and backend
├── docs/screenshots/               # Project UI screenshots folder
├── backend/
│   ├── src/
│   │   ├── config/                 # env loader, Supabase client, hybrid pricing config
│   │   ├── controllers/            # lead, pricing, and public report handlers
│   │   ├── lib/                    # Gemini client, intake schema, OG PNG renderer, tests
│   │   ├── middleware/             # IP rate limiters
│   │   ├── routes/                 # Express routers (/api/leads, /api/pricing, /api/reports)
│   │   ├── services/               # OpenRouter pricing, Supabase leads/reports, budget cap, Resend
│   │   ├── types/                  # Backend TypeScript interfaces
│   │   └── index.ts                # Express app entrypoint & crawler /reports/:slug handler
│   ├── supabase/
│   │   ├── schema.sql              # Complete Supabase schema + RLS + RPCs
│   │   └── migrations/             # SQL migration fixes
│   ├── .env.example                # Backend environment variable placeholders
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/             # UI forms, intake card, charts, breakdown & lead cards
│   │   ├── data/                   # Verified fallback catalog & quality tier metadata
│   │   ├── lib/                    # Deterministic cost engine, API clients, validation, tests
│   │   ├── pages/                  # Home, Calculator, Results, PublicReport
│   │   └── types/                  # Frontend TypeScript interfaces
│   ├── .env.example                # Frontend environment variable placeholders
│   ├── vercel.json                 # Vercel SPA rewrites + bot crawler proxy for /reports/:slug
│   └── package.json
└── *.md                            # Architecture, tests, pricing sources, prompts, audit & plan docs
```

---

## Installation and Local Setup

### Prerequisites

- **Node.js `22.6.0` or higher** (Node 22 LTS recommended — required for `node --experimental-strip-types`)
- **npm** (included with Node.js)
- **Git**
- Accounts / keys for **Supabase**, **Google Gemini**, and **Resend** *(calculator, results dashboard, and live OpenRouter pricing also run without Gemini or Resend keys)*

### 1. Clone the Repository

```bash
git clone https://github.com/nandiniparmar9691/-llm-cost-optimizer.git
cd -llm-cost-optimizer
```

### 2. Install Dependencies

**Backend:**
```bash
cd backend
npm install
cd ..
```

**Frontend:**
```bash
cd frontend
npm install
cd ..
```

### 3. Create Environment Files

Copy the example templates and fill in your own keys (never commit `.env` files to Git):

**Windows PowerShell:**
```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

**macOS / Linux (bash/zsh):**
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

> Leave `VITE_API_URL` and `VITE_API_BASE_URL` blank in `frontend/.env` during local development so Vite's built-in proxy ([`frontend/vite.config.ts`](frontend/vite.config.ts)) automatically forwards `/api` and social-crawler `/reports` requests to `http://localhost:3001`.

### 4. Start Local Development Servers

Open **two terminals** inside the project root:

**Terminal 1 — Backend (`http://localhost:3001`):**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend (`http://localhost:5173`):**
```bash
cd frontend
npm run dev
```

Open the local Vite URL printed in Terminal 2 (`http://localhost:5173`).

---

## Environment Variables

> Never place secret keys in `frontend/.env` or commit real `.env` files. Users must create their own local `.env` files from the `.env.example` templates.

### Backend (`backend/.env` — from [`backend/.env.example`](backend/.env.example))

| Variable | Description |
| --- | --- |
| `PORT` | Server port (defaults to `3001` locally; set automatically by Render) |
| `FRONTEND_ORIGIN` | Allowed frontend origin for CORS and shareable links (e.g. `http://localhost:5173` or your Vercel URL, no trailing `/`) |
| `BACKEND_PUBLIC_URL` | Public backend base URL used in `og:image` tags (e.g. `http://localhost:3001` or your Render URL, no trailing `/`) |
| `TRUST_PROXY` | Proxy IP setting (`false` locally; set to `1` behind Render so rate limiters read real client IPs) |
| `OPENROUTER_MODELS_URL` | OpenRouter models pricing URL (`https://openrouter.ai/api/v1/models`) |
| `OPENROUTER_API_KEY` | Optional OpenRouter API key (public pricing works without one) |
| `OPENROUTER_TIMEOUT_MS` | OpenRouter fetch timeout in ms (`10000`) |
| `PRICING_CACHE_TTL_MS` | Pricing cache duration in ms (`3600000` = 1 hour) |
| `PRICING_RETRY_COOLDOWN_MS` | Backoff window after failed OpenRouter refresh (`60000`) |
| `GEMINI_API_KEY` | Google Gemini API key for server-side Plain-English AI Intake *(optional; manual form works without it)* |
| `GEMINI_MODEL` | Gemini model ID (`gemini-3.5-flash-lite`) |
| `LLM_DAILY_BUDGET_USD` | Hard daily UTC spending cap for Gemini calls (`5`) |
| `OPENAI_API_KEY` | Optional fallback OpenAI key if Gemini is unconfigured |
| `OPENAI_MODEL` | Fallback OpenAI model (`gpt-4o-mini`) |
| `LEADS_RATE_LIMIT_MAX` | Max lead submissions per IP per window (`10`) |
| `LEADS_RATE_LIMIT_WINDOW_MS` | Lead rate-limit window in ms (`900000` = 15 min) |
| `INTAKE_RATE_LIMIT_MAX` | Max AI intake calls per IP per window (`20`) |
| `INTAKE_RATE_LIMIT_WINDOW_MS` | Intake rate-limit window in ms (`900000` = 15 min) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SECRET_KEY` | Supabase secret / `service_role` key (backend only) |
| `RESEND_API_KEY` | Resend API key for confirmation emails |
| `RESEND_FROM_EMAIL` | Verified Resend sender email address |

### Frontend (`frontend/.env` — from [`frontend/.env.example`](frontend/.env.example))

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Deployed backend URL used in production builds (leave blank in local Vite dev) |
| `VITE_API_BASE_URL` | Alternative alias for backend API base URL (`VITE_API_BASE_URL` takes precedence if both are set) |

---

## API Endpoints

Implemented in [`backend/src/index.ts`](backend/src/index.ts) and [`backend/src/routes/`](backend/src/routes/reportRoutes.ts):

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{ ok, aiConfigured, emailConfigured }` boolean readiness flags |
| `GET` | `/api/pricing` | Returns live cached OpenRouter prices merged with verified hybrid provider/tier metadata |
| `POST` | `/api/intake/parse` | Parses plain-English workload descriptions (`<=2000` chars) via Gemini (`20 req / 15 min` per IP, `$5/day` cap) |
| `POST` | `/api/leads` | Validates and stores opt-in lead/price-watch submissions in Supabase (`10 req / 15 min` per IP) and triggers Resend email |
| `POST` | `/api/reports` | Saves a sanitized, privacy-safe report snapshot in `public.reports` and returns `{ slug, reportUrl, ogImageUrl, report }` (`30 req / 15 min` per IP) |
| `GET` | `/api/reports/:slug` | Retrieves a public report snapshot by slug without private lead fields |
| `GET` | `/api/reports/:slug/og.png` | Dynamically renders a `1200×630` PNG social card showing that report's savings |
| `GET` | `/reports/:slug` | Serves Open Graph and Twitter Card `<meta>` tags for crawlers / injected SPA HTML |

---

## Database Setup

1. Open your **Supabase Dashboard → SQL Editor → New query**.
2. Paste and run [`backend/supabase/schema.sql`](backend/supabase/schema.sql).
   *(If you already created `leads` and `llm_daily_usage` earlier and only need to apply the `reports` + `reserve_gemini_budget` fix, run [`backend/supabase/migrations/20261220_fix_reports_and_budget.sql`](backend/supabase/migrations/20261220_fix_reports_and_budget.sql).)*
3. This creates three Row-Level-Security (RLS) protected tables and two PostgreSQL RPCs:
   - `public.leads` — Private email, optional company/role/spend band, savings summary, case-insensitive unique email index (`leads_email_lower_uidx`).
   - `public.llm_daily_usage` — Daily UTC AI token and cost tracking for the `$5/day` limit.
   - `public.reports` — Public cost/workload JSONB snapshots keyed by `public_slug` (no email or company fields).
   - `public.reserve_gemini_budget` & `public.finalize_gemini_usage` — Concurrency-safe `FOR UPDATE` RPC functions restricted to `service_role`.

---

## Testing

### Frontend Tests, Typecheck, Lint & Production Build

```bash
cd frontend
npm test
npx tsc -b
npm run lint
npm run build
```

### Backend Typecheck, Tests & Production Start

```bash
cd backend
npm run typecheck
npm test
npm start
```

All backend unit tests mock Supabase/external HTTP cleanly using in-memory doubles so [`backend-check` in CI](.github/workflows/ci.yml) runs without requiring live secrets. See [`TESTS.md`](TESTS.md) for the complete automated test list.

---

## Deployment

- **Frontend (Vercel):**
  - **Root Directory:** `frontend`
  - **Framework Preset:** `Vite`
  - **Build Command:** `npm run build`
  - **Output Directory:** `dist`
  - **Environment Variable:** `VITE_API_URL=https://llm-cost-optimizer-c25r.onrender.com`
  - [`frontend/vercel.json`](frontend/vercel.json) rewrites SPA routes (`/calculator`, `/results`, `/reports/:slug`) to `/index.html` and forwards social bot `User-Agent` traffic on `/reports/:slug` to the Render Express backend for dynamic Open Graph / Twitter metadata.
- **Backend (Render):**
  - **Root Directory:** `backend`
  - **Build Command:** `npm install --include=dev && npm run typecheck`
  - **Start Command:** `npm start` *(uses `"engines": { "node": ">=22.6.0" }` in [`backend/package.json`](backend/package.json))*
  - **Environment Variables:** Set `NODE_ENV=production`, `TRUST_PROXY=1`, `FRONTEND_ORIGIN=https://llm-cost-optimizer-mauve.vercel.app`, `BACKEND_PUBLIC_URL=https://llm-cost-optimizer-c25r.onrender.com`, plus your Supabase, Gemini, and Resend variables.

---

## Security and Privacy

- **Server-Side Secrets Only:** `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, and `RESEND_API_KEY` stay strictly inside `backend/.env` / Render environment variables and are never exposed in frontend code or `frontend/dist/`. `.gitignore` excludes all `.env` files.
- **Row Level Security (RLS):** Enabled on `leads`, `llm_daily_usage`, and `reports` with zero `anon` / public access policies.
- **Privacy-Safe Public Sharing:** `/reports/:slug` queries `public.reports` via a stripped DTO (`PublicReportData`) that omits email, company name, role, and spend band, and redacts any accidental email strings in labels.
- **Abuse & Spend Protection:** IP-based rate limits (`TRUST_PROXY`-aware), `2,000`-character AI intake cap, `32kb` JSON body limit, and a persistent PostgreSQL-locked `$5/day` Gemini spending budget.

---

## Known Limitations

- **Resend Sender Domain Rule:** When `RESEND_FROM_EMAIL` uses Resend's `@resend.dev` test address, Resend restricts email delivery (`HTTP 403`) solely to the Resend account owner's email until a custom domain is verified at [resend.com/domains](https://resend.com/domains).
- **Render Cold Starts:** Free-tier Render backend instances sleep after inactivity, causing a 15–30 second delay on the first API call after idle periods.
- **Gemini Cost Cap Estimation:** Daily `$5/day` tracking uses conservative rate estimates (`getConservativeGeminiRatesPer1M`) as an operational safety limit rather than exact Google Cloud billing invoices.
- **Pending Customer Interviews & Remaining Screen Captures:** Three real customer interviews in [`CUSTOMER_CONVERSATIONS.md`](CUSTOMER_CONVERSATIONS.md) are pending; main screenshots (`landing-page.jpg`, `calculator.jpg`, `results-dashboard.jpg`) are included, while standalone post-parse AI Intake and `/reports/:slug` views can still be added to `docs/screenshots/`.

---

## Future Improvements

- Verify a custom sending domain in Resend for arbitrary visitor confirmation emails.
- Complete and document 3 genuine customer interviews in [`CUSTOMER_CONVERSATIONS.md`](CUSTOMER_CONVERSATIONS.md).
- Add automated Playwright end-to-end UI tests and post-launch funnel analytics ([`METRICS.md`](METRICS.md)).
- Record a product walkthrough demo video and add standalone screenshots of the post-parse AI Intake state and `/reports/:slug` view.

---

## Documentation Index

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — System design and component data flow
- [`PRICING_SOURCES.md`](PRICING_SOURCES.md) — Official provider pricing tables & URLs
- [`MODEL_TIERS.md`](MODEL_TIERS.md) — Model tiers, task suitability & routing assumptions
- [`PROMPTS.md`](PROMPTS.md) — AI Intake prompts, output JSON schema & failed prompt notes
- [`TESTS.md`](TESTS.md) — Automated test coverage and commands
- [`FINAL_AUDIT.md`](FINAL_AUDIT.md) — Day 7 pre-submission audit findings
- [`BUILD_LOG.md`](BUILD_LOG.md) & [`RETRO.md`](RETRO.md) — Build journal and lessons learned
- [`GTM.md`](GTM.md), [`UNIT_ECONOMICS.md`](UNIT_ECONOMICS.md), [`METRICS.md`](METRICS.md), [`LANDING_COPY.md`](LANDING_COPY.md), [`CUSTOMER_CONVERSATIONS.md`](CUSTOMER_CONVERSATIONS.md)

---

## Author

Built by **[nandiniparmar9691](https://github.com/nandiniparmar9691)** for **Meterline**.

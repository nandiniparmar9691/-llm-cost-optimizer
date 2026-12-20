# System Architecture (`ARCHITECTURE.md`)

## Overview

The **LLM Cost Optimizer** separates the React frontend (`frontend/`) from the Express + TypeScript backend (`backend/`) so API keys, database credentials, rate limits, and cost caps stay strictly server-side.

## Backend Components (`backend/src/`)

- **Environment & Database Config (`config/env.ts`, `config/supabase.ts`):**
  - Resolves `backend/.env` relative to the backend source folder regardless of terminal working directory.
  - Connects to Supabase PostgreSQL using `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (or `SUPABASE_SERVICE_ROLE_KEY`). Both tables (`public.leads` and `public.llm_daily_usage`) enable Row Level Security (RLS) with no public/anon access policies.
- **Dynamic Pricing (`config/pricingConfig.ts`, `services/pricingService.ts`, `routes/pricingRoutes.ts`):**
  - `GET /api/pricing` fetches live input/output prices from OpenRouter, caches them (`PRICING_CACHE_TTL_MS`), and merges them with manually verified quality tiers, task suitability, prompt caching, and batch pricing.
- **Lead Capture API (`types/lead.ts`, `services/leadService.ts`, `controllers/leadController.ts`, `routes/leadRoutes.ts`):**
  - `POST /api/leads` validates required `email`, optional `companyName`, `role`, `monthlyLlmSpendBand`, numeric spend/savings figures, and optional `reportUrl`.
  - Sanitizes strings, handles duplicate emails safely (PostgreSQL unique index `23505` -> HTTP `200 duplicate: true`), and stores records in `public.leads`.
- **Transactional Email (`services/emailService.ts`):**
  - Sends confirmation emails via Resend (`https://api.resend.com/emails`) only after a new lead is persisted in Supabase.
  - Uses `RESEND_API_KEY` and `RESEND_FROM_EMAIL`, links to `reportUrl` when provided (or `${FRONTEND_ORIGIN}/results` otherwise), and retains the saved lead if email delivery fails.
- **Abuse Protection (`middleware/rateLimit.ts`, `index.ts`):**
  - IP-based rate limiting using Express `req.ip` (`TRUST_PROXY=false` by default so untrusted `X-Forwarded-For` headers cannot spoof IPs):
    - `POST /api/leads`: `10` requests per `15` minutes (`LEADS_RATE_LIMIT_MAX`, `LEADS_RATE_LIMIT_WINDOW_MS`) -> HTTP `429`.
    - `POST /api/intake/parse`: `20` requests per `15` minutes (`INTAKE_RATE_LIMIT_MAX`, `INTAKE_RATE_LIMIT_WINDOW_MS`) -> HTTP `429`.
  - Enforces a `2,000`-character limit on `POST /api/intake/parse` descriptions and `32kb` JSON body limit.
- **Hard `$5/day` Gemini Budget Cap (`services/llmBudgetService.ts`, `lib/llmClient.ts`, `backend/supabase/schema.sql`, `backend/supabase/migrations/`):**
  - Persists daily usage per UTC date in `public.llm_daily_usage` via atomic PostgreSQL row-locking functions (`reserve_gemini_budget` and `finalize_gemini_usage` using qualified table aliases `u.*` to avoid `42702` variable conflicts), plus an in-process serialization mutex to block concurrent race conditions.
  - Pre-reserves conservative upper-bound request cost (`maxOutputTokens: 2048`) before calling Gemini, finalizes actual `usageMetadata` tokens when available, and keeps conservative fallback charges on failed/unmetered requests.
  - Note on estimation limitations: cost tracking uses conservative USD-per-token estimates (`getConservativeGeminiRatesPer1M`) as an operational safety guardrail, not exact Google Cloud billing invoices.
  - Resets automatically at `00:00 UTC` via a new date key; when exhausted, returns HTTP `429` (`AI_DAILY_BUDGET_EXCEEDED`) with `fallbackToManual: true` so the manual calculator remains usable.
- **Public Shareable Reports & Dynamic Open Graph Previews (`types/report.ts`, `services/reportService.ts`, `controllers/reportController.ts`, `routes/reportRoutes.ts`, `lib/ogImage.ts`, `index.ts`):**
  - `POST /api/reports` stores a sanitized, privacy-safe cost optimization snapshot in `public.reports` under an unguessable URL slug (`public_slug`) without any email, company name, role, or lead identifiers.
  - `GET /api/reports/:slug` returns the public DTO (or `404` when invalid/not found); `GET /api/reports/:slug/og.png` renders a unique `1200×630` PNG card in pure TypeScript (`node:zlib`) showing monthly savings, percentage saved, current/optimized spend, and annual savings.
  - `GET /reports/:slug` serves crawler-compatible `og:*` and `twitter:*` metadata tags (injected directly into built `frontend/dist/index.html` or served to social bots via Vite proxy bypass in development).

## Frontend Components (`frontend/src/`)

- **Calculator & AI Intake (`pages/Calculator.tsx`, `components/WorkloadFormSection.tsx`, `components/PlainEnglishIntakeCard.tsx`):**
  - Supports manual workload entry (Day 2), optional plain-English AI parsing (Day 4), and live backend pricing with offline fallback.
- **Deterministic Cost Engine (`lib/costEngine.ts`, `data/pricing.ts`):**
  - Runs 100% deterministically in TypeScript across 6 providers × 3 tiers without double-counting savings.
- **Results Dashboard, Public Report Page & Lead Capture (`pages/Results.tsx`, `pages/PublicReport.tsx`, `components/WorkloadBreakdownCard.tsx`, `components/SavingsCharts.tsx`, `components/LeadCaptureCard.tsx`, `lib/reportsApi.ts`, `lib/leadsApi.ts`):**
  - Renders 5 summary cards, 3 visual charts, per-workload breakdowns, Top 3 model comparisons, and shareable `/reports/:slug` links loadable without login or `localStorage`.
  - Shows the Meterline CTA when savings exceed `$1,000/mo`.
  - Shows the responsive shadcn/ui `LeadCaptureCard` (`mode="price-watch"` when monthly savings are below `$50`, or `mode="standard"` otherwise), passing the generated shareable `reportUrl` so Resend emails link directly to the user's saved report.

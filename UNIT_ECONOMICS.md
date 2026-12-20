# Unit Economics & Operating Cost Guardrails (`UNIT_ECONOMICS.md`)

> **Transparency Note:** Dollar-per-parse token rates below use our conservative backend engineering estimates (`getConservativeGeminiRatesPer1M` in `backend/src/services/llmBudgetService.ts`), not exact Google Cloud billing invoices. Actual production traffic and Meterline revenue conversion have not been measured yet prior to deployment.

## 1. Variable AI Cost Per Plain-English Intake Request

- **Default Model (`GEMINI_MODEL`):** `gemini-3.5-flash-lite` (fallback alias from deprecated `gemini-2.5-flash`).
- **Conservative Cap Rates Used in Code:**
  - Input tokens: `$0.30 / 1M`
  - Output tokens: `$2.50 / 1M` (`GEMINI_MAX_OUTPUT_TOKENS = 2048`)
- **Observed Sample Call (`tests/live-intake-test`):**
  - Prompt + response observed on `gemini-3.5-flash-lite`: `909` input tokens + `233` output tokens.
  - Estimated cost at cap rates: `(909 / 1,000,000 * $0.30) + (233 / 1,000,000 * $2.50) = ~$0.00086` per successful parse.
- **Deterministic Cost Calculation & Results Sharing Cost:** `$0.00` LLM variable cost — the Day 3 cost engine runs purely in TypeScript (`costEngine.ts`) and OG PNGs render deterministically in Node (`ogImage.ts`).

## 2. Hard Abuse & Budget Caps Implemented in Code

| Guardrail | Implemented Limit | Source |
| --- | --- | --- |
| Gemini Daily Budget Cap | `$5.00 USD / UTC day` (`~$150/mo` worst-case AI bill) | `LlmBudgetService` + `public.reserve_gemini_budget` |
| Intake Input Length Cap | `2,000` characters max per request | `POST /api/intake/parse` |
| Intake IP Rate Limit | `20` requests / `15 min` per IP | `middleware/rateLimit.ts` |
| Lead Submit IP Rate Limit | `10` requests / `15 min` per IP | `middleware/rateLimit.ts` |
| Report Create IP Rate Limit | `30` requests / `15 min` per IP | `routes/reportRoutes.ts` |

- At an average estimated `~$0.001–$0.003` per parse, `$5/day` covers roughly `1,600–5,000` AI parses per day before cleanly shifting visitors to the manual calculator (`HTTP 429`).

## 3. Infrastructure Components (Pre-Deployment Baseline)

- **Frontend Static Hosting (Vercel):** Free / Hobby tier for Vite static build (`frontend/dist`), zero SSR compute cost per page view.
- **Backend API Server (Render / Node):** Single lightweight Express process (`npm start`) caching OpenRouter pricing in memory (1-hour TTL) to minimize outbound network calls.
- **Database (Supabase PostgreSQL):** Stores compact rows in `leads`, `llm_daily_usage`, and JSONB snapshots in `reports` with RLS enabled.
- **Email (Resend):** Transactional email triggered only once per unique non-duplicate email lead (`23505` duplicates do not trigger repeat emails).

# Product & Engineering Metrics (`METRICS.md`)

> **Honesty Note:** Production analytics and user conversion telemetry have not been collected yet because the application has not been deployed publicly. This file separates signals that are **already recorded in Supabase** from metrics that **require post-deployment instrumentation**.

## 1. Metrics Already Recorded in Supabase

| Table | Stored Signal | Purpose |
| --- | --- | --- |
| `public.reports` | Count of generated public reports, spend totals, savings breakdown, workload count, `created_at` | Measures calculator analysis completions & savings distribution across real runs (privacy-safe: no PII stored). |
| `public.leads` | Lead email count, optional `company_name` / `role` / `monthly_llm_spend_band`, `is_price_watch`, `created_at` | Separates high-intent optimization leads from `<$50/mo` price-watch signups. |
| `public.llm_daily_usage` | Daily UTC `request_count`, `input_tokens`, `output_tokens`, `estimated_cost_usd`, `reserved_cost_usd` | Enforces the mandatory `$5/day` Gemini spending cap and tracks daily AI intake volume. |

## 2. Metrics Not Yet Instrumented (Planned Post-Launch)

- Landing page -> Calculator click-through rate (`CTA clicks / unique visitors`).
- AI Intake vs. Manual Entry share (`AI-assisted runs / total calculator runs`) and AI fallback rate (`AI errors / AI attempts`).
- Shared report viral loop (`unique visitors arriving via /reports/:slug -> new calculations started`).
- Resend confirmation email open/click rate and Meterline consultation conversion rate for `>$1,000/mo` stacks.

## 3. Reliability & Guardrail SLIs

- **Cost Engine Accuracy:** `sum(downgrade + caching + batch + routing + meterline) === currentMonthlyCost - optimizedMonthlyCost` (verified by automated tests in `frontend/src/lib/__tests__/costEngine.test.ts`).
- **Pricing Freshness:** `metadata.stale` flag in `GET /api/pricing` (`false` when OpenRouter synced within `PRICING_CACHE_TTL_MS`, `true` during fallback).
- **Daily AI Spend Cap:** `estimated_cost_usd + reserved_cost_usd <= $5.00` per UTC day in `public.llm_daily_usage`.

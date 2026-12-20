# Engineering Retrospective (`RETRO.md`)

## Project Summary (Days 1–6)

Over six build milestones, we built **LLM Cost Optimizer** for Meterline using React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Express, Supabase PostgreSQL, Gemini, and Resend.

---

## What Went Well

1. **Deterministic Cost Engine Separate from AI Intake (`costEngine.ts`)**
   - Keeping AI strictly scoped to parsing plain-English descriptions into structured fields (`POST /api/intake/parse`) prevented AI math hallucinations.
   - Sequential optimization math (model downgrade → prompt caching → 24h batch pricing → model routing → Meterline 20% discount) stays predictable and prevents double-counting savings.

2. **Hybrid Live + Verified Pricing Architecture (`pricingService.ts`)**
   - Merging dynamic OpenRouter API pricing with verified manual metadata (quality tiers, task suitability, prompt caching, batch pricing, official source URLs) gives users fresh rates without silently breaking calculators when OpenRouter omits features or goes offline.

3. **Security & Abuse Guardrails Built Server-Side**
   - API keys (`GEMINI_API_KEY`, `SUPABASE_SECRET_KEY`, `RESEND_API_KEY`) never touch the Vite frontend bundle.
   - IP rate limiting (`POST /api/leads`, `POST /api/intake/parse`), `2,000`-character input caps, and a PostgreSQL-locked `$5/day` Gemini spending budget protect endpoints against automated abuse and billing spikes.

4. **Privacy-By-Design Public Shareable Reports (`reportService.ts`, `PublicReport.tsx`)**
   - Instead of querying `public.leads` for shared links, reports live in a separate `public.reports` table with a stripped public DTO (`PublicReportRecord`).
   - Private fields (`email`, `companyName`, `role`, `monthlyLlmSpendBand`) do not exist on `public.reports`, and optional label strings are server-side sanitized to redact accidental email patterns.

5. **Zero-Native-Dependency Dynamic OG Images (`ogImage.ts`)**
   - Rendering `1200×630` PNG cards directly in TypeScript with `node:zlib` avoided native `canvas`/`sharp` build issues across Windows and Linux while giving every unique report slug its own savings preview image.

---

## Challenges & How We Fixed Them

1. **ESM Import Order & `.env` Loading on Windows**
   - Under `tsx watch` and Node ES modules, imported modules can read `process.env` before `dotenv.config()` runs if environment loading sits inside `supabase.ts` or downstream files.
   - **Fix:** Centralized path resolution relative to `backend/` in `backend/src/config/env.ts` and imported it first at the top of `backend/src/index.ts`.

2. **Crawler Social Previews on a Client-Rendered Vite SPA**
   - Because Vite compiles a client-side React SPA, social media bots (`Twitterbot`, `Slackbot`, `LinkedInBot`, Discord) do not execute JavaScript to see client-side `<meta>` tags.
   - **Fix:** Express serves `/reports/:slug` with dynamic `og:*` / `twitter:*` tags injected into `frontend/dist/index.html` (or crawler-targeted HTML + browser fallback in local dev, assisted by Vite's proxy bypass for crawler User-Agents).

3. **Bitmap Typography Width Overflow in Dynamic OG Cards**
   - First visual inspection of generated `og-preview.png` showed long annual savings values (`$28,200.00/YR`) clipping past the right edge of the bottom metric cards at fixed `scale=5`.
   - **Fix:** Added a width-measurement auto-scaler (`fitTextScale`) so currency strings and header labels automatically step down cleanly to fit available card bounds.

4. **React Compiler ESLint Rules**
   - ESLint's React Compiler plugin flagged memoization dependency mismatches in `Results.tsx` (`handleEnsureReportUrl`), which we resolved cleanly to keep `eslint .` error-free.

---

## Key Technical Trade-offs

- **PostgreSQL-backed Budget Locking vs. Simple In-Memory Counters:** Implementing atomic row locks (`reserve_gemini_budget`) in Supabase added SQL schema setup steps, but prevents parallel requests or server restarts from bypassing the `$5/day` Gemini limit.
- **Custom Pure-TS PNG Bitmap Renderer vs. Satori/Sharp:** Our `node:zlib` renderer uses clean bitmap glyphs instead of custom WebFonts, trading typographic flourish for zero native dependencies and fast deterministic PNG output (~16 KB per image).
- **Separate `public.reports` Snapshot vs. Dynamic Re-computation:** Storing a frozen cost snapshot (`workloads_summary`, `savings_by_lever`, totals) ensures shared links never silently change numbers weeks later if upstream model prices change, at the minor cost of storing one small JSONB snapshot per report.

---

## Honest Limitations & What Could Not Be Tested Locally

- **Live Supabase `public.reports` Execution:** While `public.leads` and `public.llm_daily_usage` exist in live Supabase, the new `public.reports` table in `backend/supabase/schema.sql` must be executed by the project owner in Supabase SQL Editor before live `POST /api/reports` / `GET /api/reports/:slug` calls persist to the hosted database. Automated tests verified the complete controller/service/privacy/OG/crawler pipeline using deterministic repository doubles.
- **Live Public Social Crawler Scraping:** External scrapers (X/Twitter Card Validator, LinkedIn Post Inspector, Facebook Debugger) require a publicly reachable HTTPS domain (`BACKEND_PUBLIC_URL` / `FRONTEND_ORIGIN`) and therefore cannot verify `localhost` URLs until deployment.
- **Live Verified-Domain Resend Delivery:** Resend email template generation and fallback retention are tested via automated mocks; live inbox delivery requires a verified sender domain (`RESEND_FROM_EMAIL`) configured in Resend.
- **Customer Interviews:** No customer interviews were conducted during this engineering sprint; threshold copy (`<$50/mo` price-drop alert and `>$1,000/mo` Meterline recommendation) follows the official assignment specification and remains to be validated with real users after deployment.

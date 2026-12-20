# Automated Tests (`TESTS.md`)

## Test Files

1. **Frontend Cost Engine & Dynamic Pricing Tests:** `frontend/src/lib/__tests__/costEngine.test.ts`
2. **Frontend Lead Capture API & Validation Tests:** `frontend/src/lib/__tests__/leadsApi.test.ts`
3. **Backend AI Intake API, Schema & Fallback Tests:** `backend/src/lib/__tests__/intakeSchema.test.ts`
4. **Backend Dynamic Pricing Service & `/api/pricing` Tests:** `backend/src/lib/__tests__/pricingService.test.ts`
5. **Backend Day 5 Leads, Resend Email, Rate Limiting & `$5/day` Budget Cap Tests:** `backend/src/lib/__tests__/day5Features.test.ts`
6. **Backend Day 6 Public Reports, OG PNG & Crawler Metadata Tests:** `backend/src/lib/__tests__/day6Reports.test.ts`
7. **Frontend Shareable Report API & Privacy Tests:** `frontend/src/lib/__tests__/reportsApi.test.ts`

## Commands to Run Tests

### Frontend Tests, Lint & Build
```bash
cd frontend
npm test
npm run lint
npm run build
```

### Backend TypeScript Check & Tests
```bash
cd backend
npm run typecheck
npm test
```

---

## What Each Test Checks

### Frontend Cost Engine & Pricing Integration (`14 tests`)
1. **`pricing catalog covers all 6 providers with 3 models each`** — Verifies all 6 provider categories and all 18 models have pricing entries.
2. **`1. calculates basic monthly input and output token cost accurately`** — Checks `Monthly Requests × Avg Tokens` and `(Tokens / 1,000,000) × Price` on `gpt-6.3-astra`.
3. **`2. aggregates multiple workloads accurately`** — Verifies multi-workload totals and annual savings (`× 12`).
4. **`3. model downgrade respects quality requirements and never drops Must Stay Frontier below flagship`** — Verifies `must-stay-frontier`, `good-enough`, and `cheapest-that-works` rules.
5. **`4. prompt caching uses official cached input pricing and never assumes cached tokens are free`** — Checks official cached input rate math on `claude-sonnet-5-5`.
6. **`5. batch processing applies only to the 24h-deferrable share and does not double-discount cached tokens`** — Verifies batch pricing applies only to uncached input tokens + output tokens for the deferrable share.
7. **`6. model routing splits traffic to a smaller model without exceeding configured share`** — Verifies traffic split and positive routing savings.
8. **`7. Meterline 20% discount applies separately and only to eligible standard list-price usage`** — Confirms Meterline's 20% discount excludes provider-cached and batch-discounted tokens.
9. **`8. unsupported caching or batch pricing is marked unavailable with zero invented savings`** — Checks `ministral-3-3b` and `deepseek-v4-pro` unavailable behavior.
10. **`9. prevents double-counting: caching runs on replaced model and sum of step savings equals total savings`** — Confirms `downgrade + caching + batch + routing + meterline === currentMonthlyCost - optimizedMonthlyCost`.
11. **`10. accepts dynamic backend pricing catalog while preserving sequential savings without double-counting`** — Confirms dynamic OpenRouter pricing updates flow through `analyzeWorkload` accurately.
12. **`11. derived provider structure covers all 6 providers and 3 tiers without duplicate static definitions`** — Verifies `buildProvidersFromPricing` produces all 6 providers with 3 tiers each.
13. **`12. verified fallback pricing payload validates cleanly and preserves all 6 providers`** — Confirms `buildVerifiedFallbackPricingResponse` and `isValidPricingApiResponse`.
14. **`13. top 3 model comparison strictly filters by task suitability and quality tier and sorts by cost`** — Verifies `topModelOptions` task filtering, quality tier enforcement, and ascending cost sort.

### Frontend Lead Capture API & Validation (`2 tests`)
1. **`1. validates lead email format and optional fields cleanly`** — Verifies empty email, invalid email format, optional field max-length limits, and valid lead input.
2. **`2. submitLead handles 201 success, 429 rate-limit error, and network failures`** — Tests `POST /api/leads` response handling and error propagation.

### Frontend Shareable Report API & Privacy (`2 tests`)
1. **`1. getOrCreatePublicReport deduplicates identical analysis snapshots and strips private fields`** — Verifies report creation deduplication and ensures email/company/lead fields are never sent or returned.
2. **`2. fetchPublicReport loads valid shared reports and handles 404 cleanly`** — Verifies public report fetch on valid slugs and `404` error handling.

### Backend Day 6 Public Reports, OG PNG & Privacy (`4 tests`)
1. **`1. creates distinct shareable reports and never exposes private lead info or accidental emails`** — Verifies distinct slug generation, `404` for missing slugs, and server-side stripping/redaction of lead details or accidental email strings.
2. **`2. generates distinct 1200x630 PNG Open Graph images and crawler metadata for each report`** — Verifies PNG header & `1200×630` dimensions, distinct image output per report, and `/reports/:slug` OG + Twitter Card metadata tags.
3. **`3. Day 5 email template uses real saved report URL when present and never invents one when null`** — Ensures Resend email links point to the saved public report URL or omit the button cleanly when unavailable.
4. **`4. returns dev-safe details on ReportStorageError only outside production and handles Resend API errors safely`** — Verifies `PGRST205` dev `details` behavior (`development` vs `production`) and safe redaction of Resend JSON errors.

### Backend Day 5 Leads, Email, Rate Limits & `$5/day` Cap (`4 tests`)
1. **`1. validates lead email, optional fields, spend figures, and unsafe report URLs`** — Validates email normalization, optional `companyName`/`role`/`monthlyLlmSpendBand`, spend ranges, and blocks unsafe `javascript:` report URLs.
2. **`2. POST /api/leads inserts lead, handles duplicates, and retains lead if Resend email fails`** — Verifies `201` insert, `200 duplicate: true` on repeat email, and lead retention when Resend fails (`500`).
3. **`3. enforces IP rate limiting (HTTP 429) on both /api/leads and /api/intake/parse and ignores untrusted forwarded headers`** — Verifies `429 RATE_LIMIT_EXCEEDED`, `2000`-char intake limit (`400 INPUT_TOO_LONG`), and `X-Forwarded-For` spoof resistance when `TRUST_PROXY=false`.
4. **`4. enforces hard $5/day Gemini spending cap with persistence, concurrent protection, rollover, and conservative failure tracking`** — Verifies parallel concurrent requests cannot bypass `$5/day`, `429 AI_DAILY_BUDGET_EXCEEDED`, UTC midnight rollover, and conservative charging on failed Gemini responses.

### Backend AI Intake API, Schema & Fallback (`7 tests`)
1. **`1. validates well-formed LLM JSON with multiple workloads and inferred fields`** — Verifies multi-workload extraction, `inferredFields`, `inferenceNotes`, and `missingFields`.
2. **`2. rejects non-JSON or empty workload array responses`** — Ensures invalid JSON or empty `workloads` arrays throw validation errors.
3. **`3. strips invalid model/provider combos and out-of-range numbers without inventing values`** — Verifies mismatched provider/model pairs, negative numbers, and >100% values are cleared with warnings and added to `missingFields`.
4. **`4. throws AI_UNAVAILABLE when no backend LLM API key is configured (no fake AI)`** — Verifies that missing API keys fail cleanly with HTTP `503` (`AI_UNAVAILABLE`).
5. **`5. handles LLM timeout and invalid JSON responses safely without inventing data`** — Verifies `AI_TIMEOUT` (`504`) and `AI_INVALID_OUTPUT` (`502`) error handling in `llmClient.ts`.
6. **`6. POST /api/intake/parse validates short input and returns manual fallback when AI unavailable`** — Tests HTTP `400` validation and `503` `fallbackToManual: true` on `POST /api/intake/parse`.
7. **`7. normalizes Gemini models, sends API key via header, and retries deprecated gemini-2.5-flash 404 onto gemini-3.5-flash-lite`** — Verifies `models/` stripping, header auth (`x-goog-api-key`), deprecated `404` retry fallback, and `502` error handling on invalid models.

### Backend Dynamic Pricing Service & API (`7 tests`)
1. **`1. converts per-token OpenRouter pricing accurately and extracts provider, ID, name, and peak overrides`** — Verifies USD/token to USD/1M conversion and DeepSeek UTC peak extraction.
2. **`2. validates pricing data and rejects missing, negative, NaN, or malformed entries`** — Rejects negative sentinels, missing fields, `NaN`, and invalid payloads.
3. **`3. covers all 6 required providers with 3 tiers each and preserves hybrid config when caching/batch unavailable`** — Confirms hybrid merge preserves unavailable flags and unlisted fallback.
4. **`4. caches pricing in memory, deduplicates concurrent calls, and refreshes after TTL expires`** — Tests single-flight deduplication, cache hits, and TTL expiry refresh.
5. **`5. handles OpenRouter API failures and timeouts without overwriting verified prices`** — Verifies stale live cache retention and cold-start verified fallback.
6. **`6. never replaces verified prices with invalid API prices (e.g. $0 or negative per-model)`** — Protects verified prices from corrupt per-model API values.
7. **`7. GET /api/pricing endpoint returns complete pricing payload with zero secrets exposed`** — Tests HTTP `200`, all required response fields, and secret non-exposure.

---

## Actual Test Results

- **Run date:** 2026-12-20
- **Backend (`cd backend; npm run typecheck; npm test`):** **22 passed, 0 failed** in `1386.25 ms` (`tsc --noEmit` also passed with 0 errors).
- **Frontend (`cd frontend; npm test; npm run lint; npm run build`):** **18 passed, 0 failed** in `332.16 ms` (`eslint .`, `tsc -b`, and `vite build` also passed with 0 errors).
- **Total automated tests passing:** **40 / 40**
- **Live Integration Note:** End-to-end live `POST /api/intake/parse` returned `HTTP 200` using live Supabase budget RPC (`reserve_gemini_budget` / `finalize_gemini_usage`) and live Gemini API (`gemini-3.5-flash-lite`), confirming SQL budget fixes and AI intake work together live.

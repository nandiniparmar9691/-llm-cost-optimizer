# Automated Tests (`TESTS.md`)

## Test Files

1. **Frontend Cost Engine Tests:** `frontend/src/lib/__tests__/costEngine.test.ts`
2. **Backend AI Intake Schema & Fallback Tests:** `backend/src/lib/__tests__/intakeSchema.test.ts`

## Commands to Run Tests

### Frontend Cost Engine Tests
```bash
cd frontend
npm test
```

### Backend AI Intake Tests
```bash
cd backend
npm test
```

---

## What Each Test Checks

### Frontend Cost Engine (`10 tests`)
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

### Backend AI Intake Schema & Fallback (`4 tests`)
1. **`1. validates well-formed LLM JSON with multiple workloads and inferred fields`** — Verifies multi-workload extraction, `inferredFields`, `inferenceNotes`, and `missingFields`.
2. **`2. rejects non-JSON or empty workload array responses`** — Ensures invalid JSON or empty `workloads` arrays throw validation errors.
3. **`3. strips invalid model/provider combos and out-of-range numbers without inventing values`** — Verifies mismatched provider/model pairs, negative numbers, and >100% values are cleared with warnings and added to `missingFields`.
4. **`4. throws AI_UNAVAILABLE when no backend LLM API key is configured (no fake AI)`** — Verifies that missing API keys fail cleanly with HTTP `503` (`AI_UNAVAILABLE`) so the frontend falls back to the manual form instead of returning fake AI data.

---

## Actual Test Results

- **Run date:** 2026-12-18
- **Backend (`cd backend && npm test`):** **4 passed, 0 failed** in `665.72 ms` (`tsc --noEmit` also passed with 0 errors).
- **Frontend (`cd frontend && npm test`):** **10 passed, 0 failed** in `694.75 ms` (`tsc -b`, `npm run lint`, and `npm run build` also passed with 0 errors).
- **Total automated tests passing:** **14 / 14** (10 cost engine tests + 4 LLM structured output & fallback validation tests).

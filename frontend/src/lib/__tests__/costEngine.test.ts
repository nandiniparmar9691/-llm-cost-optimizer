import assert from "node:assert/strict";
import test from "node:test";
import { buildProvidersFromPricing } from "../../data/models.ts";
import { MODEL_PRICING_CATALOG, getModelPricing } from "../../data/pricing.ts";
import {
  buildVerifiedFallbackPricingResponse,
  isValidPricingApiResponse,
} from "../pricingApi.ts";
import type { WorkloadInput } from "../../types/workload.ts";
import {
  analyzeWorkload,
  analyzeWorkloads,
  calculateModelUsageBreakdown,
  calculateTokenCost,
} from "../costEngine.ts";

function makeWorkload(overrides: Partial<WorkloadInput> = {}): WorkloadInput {
  return {
    id: "w-1",
    name: "Test Workload",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: "40000",
    avgInputTokens: "1500",
    avgOutputTokens: "500",
    taskType: "chat",
    qualityRequirement: "good-enough",
    repeatedPrefixPercent: "0",
    batchWaitPercent: "0",
    ...overrides,
  };
}

test("pricing catalog covers all 6 providers with 3 models each", () => {
  assert.equal(MODEL_PRICING_CATALOG.length, 18);
  const providers = new Set(MODEL_PRICING_CATALOG.map((m) => m.providerId));
  assert.equal(providers.size, 6);
});

test("1. calculates basic monthly input and output token cost accurately", () => {
  // 40,000 * 1,500 = 60M input tokens; 40,000 * 500 = 20M output tokens
  // GPT-6.3 Astra: $8.00 / 1M input, $40.00 / 1M output -> $480 + $800 = $1,280
  const workload = makeWorkload();
  const result = analyzeWorkload(workload);

  assert.equal(result.monthlyInputTokens, 60_000_000);
  assert.equal(result.monthlyOutputTokens, 20_000_000);
  assert.ok(Math.abs(result.currentInputCost - 480) < 1e-9);
  assert.ok(Math.abs(result.currentOutputCost - 800) < 1e-9);
  assert.ok(Math.abs(result.currentMonthlyCost - 1280) < 1e-9);
});

test("2. aggregates multiple workloads accurately", () => {
  const w1 = makeWorkload({
    id: "w-1",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: "40000",
    avgInputTokens: "1500",
    avgOutputTokens: "500",
    taskType: "chat",
    qualityRequirement: "good-enough",
  });
  const w2 = makeWorkload({
    id: "w-2",
    provider: "anthropic",
    modelId: "claude-sonnet-5-5",
    monthlyRequests: "20000",
    avgInputTokens: "2000",
    avgOutputTokens: "500",
    taskType: "code-generation",
    qualityRequirement: "must-stay-frontier",
  });

  const report = analyzeWorkloads([w1, w2]);
  assert.equal(report.workloads.length, 2);

  const sumCurrent =
    report.workloads[0].currentMonthlyCost +
    report.workloads[1].currentMonthlyCost;
  const sumOptimized =
    report.workloads[0].optimizedMonthlyCost +
    report.workloads[1].optimizedMonthlyCost;

  assert.ok(Math.abs(report.totalCurrentMonthlyCost - sumCurrent) < 1e-9);
  assert.ok(Math.abs(report.totalOptimizedMonthlyCost - sumOptimized) < 1e-9);
  assert.ok(
    Math.abs(report.totalMonthlySavings - (sumCurrent - sumOptimized)) < 1e-9
  );
  assert.ok(
    Math.abs(report.totalAnnualSavings - report.totalMonthlySavings * 12) < 1e-9
  );
});

test("3. model downgrade respects quality requirements and never drops Must Stay Frontier below flagship", () => {
  const frontierWorkload = makeWorkload({
    provider: "openai",
    modelId: "gpt-6.3-astra",
    taskType: "code-generation",
    qualityRequirement: "must-stay-frontier",
  });
  const frontierResult = analyzeWorkload(frontierWorkload);
  assert.equal(frontierResult.recommendedTier, "flagship");
  assert.equal(frontierResult.routing.status, "not-applicable");
  assert.equal(frontierResult.routing.savings, 0);

  const goodEnoughCode = makeWorkload({
    provider: "openai",
    modelId: "gpt-6.3-astra",
    taskType: "code-generation",
    qualityRequirement: "good-enough",
  });
  const goodEnoughResult = analyzeWorkload(goodEnoughCode);
  assert.notEqual(goodEnoughResult.recommendedTier, "smallest");

  const cheapestClassification = makeWorkload({
    provider: "openai",
    modelId: "gpt-6.3-astra",
    taskType: "classification",
    qualityRequirement: "cheapest-that-works",
  });
  const cheapestResult = analyzeWorkload(cheapestClassification);
  assert.equal(cheapestResult.recommendedTier, "smallest");
});

test("4. prompt caching uses official cached input pricing and never assumes cached tokens are free", () => {
  const sonnet = getModelPricing("claude-sonnet-5-5");
  if (!sonnet) throw new Error("Expected claude-sonnet-5-5 pricing");
  // 100M input tokens ($2.00/1M = $200), 0 output tokens, 50% cached ($0.10/1M)
  // Savings = 100 * 0.50 * (2.00 - 0.10) = $95.00 (NOT $100.00!)
  const usage = calculateModelUsageBreakdown(sonnet, 100_000_000, 0, 50, 0);

  assert.equal(usage.cachingStatus, "applied");
  assert.ok(Math.abs(usage.listPriceCost - 200) < 1e-9);
  assert.ok(Math.abs(usage.cachingSavings - 95) < 1e-9);
  assert.ok(Math.abs(usage.effectiveCost - 105) < 1e-9);
});

test("5. batch processing applies only to the 24h-deferrable share and does not double-discount cached tokens", () => {
  const sol = getModelPricing("gpt-6.2-sol");
  if (!sol) throw new Error("Expected gpt-6.2-sol pricing");
  // 100M input ($2.00/1M -> $200), 10M output ($10.00/1M -> $100) => $300 list price
  // 40% cached input ($0.10/1M) -> caching savings = 100 * 0.40 * (2.00 - 0.10) = $76.00
  // 20% 24h batch ($1.00/1M in, $5.00/1M out):
  //   - batch input applies ONLY to 60% uncached input: 100 * 0.60 * 0.20 * (2.00 - 1.00) = $12.00
  //   - batch output applies to 20% output: 10 * 0.20 * (10.00 - 5.00) = $10.00
  // Total batch savings = $22.00
  const usage = calculateModelUsageBreakdown(
    sol,
    100_000_000,
    10_000_000,
    40,
    20
  );

  assert.equal(usage.cachingStatus, "applied");
  assert.equal(usage.batchStatus, "applied");
  assert.ok(Math.abs(usage.cachingSavings - 76) < 1e-9);
  assert.ok(Math.abs(usage.batchSavings - 22) < 1e-9);
  assert.ok(Math.abs(usage.effectiveCost - (300 - 76 - 22)) < 1e-9);
});

test("6. model routing splits traffic to a smaller model without exceeding configured share", () => {
  const workload = makeWorkload({
    provider: "mistral",
    modelId: "mistral-small-2603",
    monthlyRequests: "100000",
    avgInputTokens: "1000",
    avgOutputTokens: "500",
    taskType: "chat",
    qualityRequirement: "good-enough",
  });

  const result = analyzeWorkload(workload, { routingPercentOverride: 30 });
  assert.equal(result.recommendedModelId, "mistral-small-2603");
  assert.equal(result.routing.status, "applied");
  assert.equal(result.routing.primaryTrafficPercent, 70);
  assert.equal(result.routing.routedTrafficPercent, 30);
  assert.equal(result.routing.routedModelId, "llama-3.1-8b-instant");
  assert.ok(result.routing.savings > 0);
});

test("7. Meterline 20% discount applies separately and only to eligible standard list-price usage", () => {
  // Already on cheapest model with 0% caching and 0% batch -> 100% is list-price usage
  const allStandard = makeWorkload({
    provider: "open-weight",
    modelId: "llama-3.1-8b-instant",
    monthlyRequests: "100000",
    avgInputTokens: "1000",
    avgOutputTokens: "1000",
    taskType: "chat",
    qualityRequirement: "cheapest-that-works",
    repeatedPrefixPercent: "0",
    batchWaitPercent: "0",
  });

  const standardResult = analyzeWorkload(allStandard);
  assert.equal(standardResult.downgrade.savings, 0);
  assert.equal(standardResult.caching.savings, 0);
  assert.equal(standardResult.batch.savings, 0);
  assert.equal(standardResult.routing.savings, 0);
  assert.ok(
    Math.abs(
      standardResult.meterline.eligibleListPriceCost -
        standardResult.currentMonthlyCost
    ) < 1e-9
  );
  assert.ok(
    Math.abs(
      standardResult.meterline.savings - standardResult.currentMonthlyCost * 0.2
    ) < 1e-9
  );

  // With 50% caching and 50% batch on GPT-6.2 Sol:
  // Only 50% * 50% = 25% of input + 50% of output stays at standard list price
  const sol = getModelPricing("gpt-6.2-sol");
  if (!sol) throw new Error("Expected gpt-6.2-sol pricing");
  const usage = calculateModelUsageBreakdown(sol, 100_000_000, 10_000_000, 50, 50);
  const expectedEligible =
    100 * 0.5 * 0.5 * sol.inputPer1M + 10 * 0.5 * sol.outputPer1M;
  assert.ok(
    Math.abs(usage.eligibleMeterlineListPriceCost - expectedEligible) < 1e-9
  );
});

test("8. unsupported caching or batch pricing is marked unavailable with zero invented savings", () => {
  const ministral = getModelPricing("ministral-3-3b");
  if (!ministral) throw new Error("Expected ministral-3-3b pricing");
  const ministralUsage = calculateModelUsageBreakdown(
    ministral,
    50_000_000,
    10_000_000,
    80,
    0
  );
  assert.equal(ministralUsage.cachingStatus, "unavailable");
  assert.equal(ministralUsage.cachingSavings, 0);

  const deepseekPro = getModelPricing("deepseek-v4-pro");
  if (!deepseekPro) throw new Error("Expected deepseek-v4-pro pricing");
  const deepseekUsage = calculateModelUsageBreakdown(
    deepseekPro,
    50_000_000,
    10_000_000,
    0,
    100
  );
  assert.equal(deepseekUsage.batchStatus, "unavailable");
  assert.equal(deepseekUsage.batchSavings, 0);
});

test("9. prevents double-counting: caching runs on replaced model and sum of step savings equals total savings", () => {
  const workload = makeWorkload({
    provider: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: "50000",
    avgInputTokens: "2000",
    avgOutputTokens: "400",
    taskType: "chat",
    qualityRequirement: "good-enough",
    repeatedPrefixPercent: "50",
    batchWaitPercent: "30",
  });

  const result = analyzeWorkload(workload);
  const recommendedPricing = getModelPricing(result.recommendedModelId);
  if (!recommendedPricing) throw new Error("Expected recommended pricing");

  // Caching savings must NEVER exceed the replaced model's standard cost or use old Astra prices
  const oldAstraCachingWouldBe = (100_000_000 / 1_000_000) * 0.5 * (8.0 - 0.4);
  assert.ok(result.caching.savings < oldAstraCachingWouldBe);

  // Exact sequential conservation check:
  // current - final === downgrade + caching + batch + routing + meterline
  const sumOfLeverSavings =
    result.downgrade.savings +
    result.caching.savings +
    result.batch.savings +
    result.routing.savings +
    result.meterline.savings;
  const actualReduction =
    result.currentMonthlyCost - result.optimizedMonthlyCost;

  assert.ok(Math.abs(actualReduction - sumOfLeverSavings) < 1e-9);
  assert.ok(Math.abs(result.monthlySavings - actualReduction) < 1e-9);

  // Sanity check calculateTokenCost helper matches costAfterDowngrade
  const expectedPostDowngrade = calculateTokenCost(
    result.monthlyInputTokens,
    result.monthlyOutputTokens,
    recommendedPricing.inputPer1M,
    recommendedPricing.outputPer1M
  ).totalCost;
  assert.ok(Math.abs(result.costAfterDowngrade - expectedPostDowngrade) < 1e-9);
});

test("10. accepts dynamic backend pricing catalog while preserving sequential savings without double-counting", () => {
  // Simulate dynamic OpenRouter update lowering GPT-6.3 Astra to $6/$30
  const dynamicCatalog = MODEL_PRICING_CATALOG.map((model) =>
    model.modelId === "gpt-6.3-astra"
      ? { ...model, inputPer1M: 6.0, outputPer1M: 30.0 }
      : model
  );

  const workload = makeWorkload({
    provider: "openai",
    modelId: "gpt-6.3-astra",
    monthlyRequests: "40000",
    avgInputTokens: "1500",
    avgOutputTokens: "500",
    taskType: "chat",
    qualityRequirement: "good-enough",
    repeatedPrefixPercent: "40",
    batchWaitPercent: "20",
  });

  const result = analyzeWorkload(workload, { pricingCatalog: dynamicCatalog });
  // 60M * $6/1M + 20M * $30/1M = $360 + $600 = $960
  assert.ok(Math.abs(result.currentMonthlyCost - 960) < 1e-9);

  const sumOfLevers =
    result.downgrade.savings +
    result.caching.savings +
    result.batch.savings +
    result.routing.savings +
    result.meterline.savings;
  assert.ok(
    Math.abs(result.currentMonthlyCost - result.optimizedMonthlyCost - sumOfLevers) < 1e-9
  );
});

test("11. derived provider structure covers all 6 providers and 3 tiers without duplicate static definitions", () => {
  const providers = buildProvidersFromPricing(MODEL_PRICING_CATALOG);
  assert.equal(providers.length, 6);
  for (const provider of providers) {
    assert.equal(provider.models.length, 3);
    assert.deepEqual(
      provider.models.map((m) => m.tier),
      ["flagship", "mid-tier", "smallest"]
    );
  }
});

test("12. verified fallback pricing payload validates cleanly and preserves all 6 providers", () => {
  const fallback = buildVerifiedFallbackPricingResponse();
  assert.equal(isValidPricingApiResponse(fallback), true);
  assert.equal(fallback.stale, true);
  assert.equal(fallback.providers.length, 6);
  assert.equal(fallback.models.length, 18);
  assert.equal(isValidPricingApiResponse({ ok: false }), false);
});

test("13. top 3 model comparison strictly filters by task suitability and quality tier and sorts by cost", () => {
  const codeFrontier = analyzeWorkload(
    makeWorkload({
      provider: "openai",
      modelId: "gpt-6.3-astra",
      taskType: "code-generation",
      qualityRequirement: "must-stay-frontier",
    })
  );
  assert.equal(codeFrontier.topModelOptions.length, 3);
  assert.ok(codeFrontier.topModelOptions.every((opt) => opt.tier === "flagship"));
  assert.ok(
    codeFrontier.topModelOptions[0].monthlyListCost <=
      codeFrontier.topModelOptions[1].monthlyListCost &&
      codeFrontier.topModelOptions[1].monthlyListCost <=
        codeFrontier.topModelOptions[2].monthlyListCost
  );

  const cheapestAgentic = analyzeWorkload(
    makeWorkload({
      provider: "openai",
      modelId: "gpt-6.3-astra",
      taskType: "agentic",
      qualityRequirement: "cheapest-that-works",
    })
  );
  assert.equal(cheapestAgentic.topModelOptions.length, 3);
  // Economy models without agentic suitability (e.g., ministral-3-3b, llama-3.1-8b-instant) must not appear
  assert.ok(
    cheapestAgentic.topModelOptions.every(
      (opt) => opt.modelId !== "ministral-3-3b" && opt.modelId !== "llama-3.1-8b-instant"
    )
  );
});

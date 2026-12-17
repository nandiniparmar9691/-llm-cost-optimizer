import {
  DEFAULT_ROUTING_PERCENT_BY_TASK,
  METERLINE_COMMITTED_DISCOUNT_RATE,
  MODEL_PRICING_CATALOG,
  getModelPricing,
} from "../data/pricing.ts";
import type {
  CostAnalysisResult,
  CostEngineOptions,
  ModelComparisonOption,
  ModelPricingRecord,
  OptimizationStepDetail,
  RoutingBreakdown,
  WorkloadCostBreakdown,
} from "../types/cost.ts";
import type {
  ModelTier,
  QualityRequirement,
  TaskType,
  WorkloadInput,
} from "../types/workload.ts";

interface ModelUsageBreakdown {
  listPriceCost: number;
  cachingSavings: number;
  batchSavings: number;
  effectiveCost: number;
  eligibleMeterlineListPriceCost: number;
  cachingStatus: "applied" | "unavailable" | "not-applicable";
  batchStatus: "applied" | "unavailable" | "not-applicable";
}

function parseFiniteNumber(raw: string, fieldName: string): number {
  const value = Number(raw.trim());
  if (raw.trim() === "" || !Number.isFinite(value)) {
    throw new Error(`Invalid numeric value for ${fieldName}: "${raw}"`);
  }
  return value;
}

export function roundCurrency(amount: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round((amount + Number.EPSILON) * factor) / factor;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(roundCurrency(amount, 2));
}

export function calculateTokenCost(
  inputTokens: number,
  outputTokens: number,
  inputPricePer1M: number,
  outputPricePer1M: number
): { inputCost: number; outputCost: number; totalCost: number } {
  const inputCost = (inputTokens / 1_000_000) * inputPricePer1M;
  const outputCost = (outputTokens / 1_000_000) * outputPricePer1M;
  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
  };
}

function getAllowedTiers(
  qualityRequirement: QualityRequirement
): readonly ModelTier[] {
  switch (qualityRequirement) {
    case "must-stay-frontier":
      return ["flagship"];
    case "good-enough":
      return ["flagship", "mid-tier"];
    case "cheapest-that-works":
      return ["flagship", "mid-tier", "smallest"];
  }
}

export function getEligibleModels(
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  pricingCatalog: readonly ModelPricingRecord[] = MODEL_PRICING_CATALOG
): readonly ModelPricingRecord[] {
  const allowedTiers = getAllowedTiers(qualityRequirement);
  return pricingCatalog.filter(
    (model) =>
      allowedTiers.includes(model.tier) &&
      model.suitableTasks.includes(taskType)
  );
}

/**
 * Computes caching and 24h batch savings on a specific model without double-counting:
 * 1) Prompt caching discounts the repeated input prefix share when supported.
 * 2) Batch pricing discounts output tokens and uncached input tokens for the 24h-deferrable share.
 * 3) Tokens still billed at standard list price remain eligible for Meterline's 20% discount.
 */
export function calculateModelUsageBreakdown(
  model: ModelPricingRecord,
  monthlyInputTokens: number,
  monthlyOutputTokens: number,
  repeatedPrefixPercent: number,
  batchWaitPercent: number
): ModelUsageBreakdown {
  const inputMillions = monthlyInputTokens / 1_000_000;
  const outputMillions = monthlyOutputTokens / 1_000_000;
  const listPriceCost =
    inputMillions * model.inputPer1M + outputMillions * model.outputPer1M;

  // Step A: Prompt caching
  let cachingSavings = 0;
  let effectiveCachedShare = 0;
  let cachingStatus: ModelUsageBreakdown["cachingStatus"] = "not-applicable";

  if (model.cachedInputPer1M === null) {
    cachingStatus = "unavailable";
  } else if (repeatedPrefixPercent > 0 && model.cachedInputPer1M < model.inputPer1M) {
    effectiveCachedShare = repeatedPrefixPercent / 100;
    cachingSavings =
      inputMillions *
      effectiveCachedShare *
      (model.inputPer1M - model.cachedInputPer1M);
    cachingStatus = "applied";
  }

  // Step B: 24h batch pricing on uncached input + output for batchWaitPercent
  let batchSavings = 0;
  let effectiveBatchShare = 0;
  let batchStatus: ModelUsageBreakdown["batchStatus"] = "not-applicable";

  if (model.batchInputPer1M === null || model.batchOutputPer1M === null) {
    batchStatus = "unavailable";
  } else if (batchWaitPercent > 0) {
    effectiveBatchShare = batchWaitPercent / 100;
    const uncachedInputShare = 1 - effectiveCachedShare;
    const batchInputSavings =
      inputMillions *
      uncachedInputShare *
      effectiveBatchShare *
      Math.max(0, model.inputPer1M - model.batchInputPer1M);
    const batchOutputSavings =
      outputMillions *
      effectiveBatchShare *
      Math.max(0, model.outputPer1M - model.batchOutputPer1M);
    batchSavings = batchInputSavings + batchOutputSavings;
    if (batchSavings > 0) {
      batchStatus = "applied";
    }
  }

  const effectiveCost = listPriceCost - cachingSavings - batchSavings;

  // Only standard real-time (non-cached, non-batch) tokens billed at list price qualify for Meterline
  const uncachedInputShare = 1 - effectiveCachedShare;
  const realtimeShare = 1 - effectiveBatchShare;
  const eligibleMeterlineListPriceCost =
    inputMillions * uncachedInputShare * realtimeShare * model.inputPer1M +
    outputMillions * realtimeShare * model.outputPer1M;

  return {
    listPriceCost,
    cachingSavings,
    batchSavings,
    effectiveCost,
    eligibleMeterlineListPriceCost,
    cachingStatus,
    batchStatus,
  };
}

function buildTopModelOptions(
  currentModel: ModelPricingRecord,
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  monthlyInputTokens: number,
  monthlyOutputTokens: number,
  pricingCatalog: readonly ModelPricingRecord[] = MODEL_PRICING_CATALOG
): readonly ModelComparisonOption[] {
  const candidates = getEligibleModels(
    taskType,
    qualityRequirement,
    pricingCatalog
  )
    .map((model) => {
      const { totalCost } = calculateTokenCost(
        monthlyInputTokens,
        monthlyOutputTokens,
        model.inputPer1M,
        model.outputPer1M
      );
      return { model, totalCost };
    })
    .sort((a, b) => a.totalCost - b.totalCost)
    .slice(0, 3);

  return candidates.map(({ model, totalCost }) => {
    const capabilities: string[] = [];
    if (model.cachedInputPer1M !== null) {
      capabilities.push(`Prompt caching ($${model.cachedInputPer1M}/1M)`);
    }
    if (model.batchInputPer1M !== null) {
      capabilities.push("24h Batch API (50% off)");
    }
    const advantages =
      capabilities.length > 0
        ? `${capabilities.join(" + ")}. ${model.tierEvidence}`
        : model.tierEvidence;

    let tradeOff = "Standard real-time pricing without provider batch or cache discounts.";
    if (model.modelId === currentModel.modelId) {
      tradeOff = "Your current baseline model; zero migration effort required.";
    } else if (model.tier !== currentModel.tier) {
      tradeOff = `Moves from ${currentModel.tier} to ${model.tier} tier; validate output quality on sample prompts before switching.`;
    } else if (model.providerId !== currentModel.providerId) {
      tradeOff = `Requires integrating ${model.providerName} API or routing through a multi-provider gateway.`;
    }

    return {
      providerId: model.providerId,
      providerName: model.providerName,
      modelId: model.modelId,
      modelName: model.modelName,
      tier: model.tier,
      monthlyListCost: totalCost,
      advantages,
      tradeOff,
    };
  });
}

function buildCachingExplanation(
  model: ModelPricingRecord,
  status: ModelUsageBreakdown["cachingStatus"],
  repeatedPrefixPercent: number,
  savings: number
): string {
  if (status === "unavailable") {
    return (
      model.pricingNote ??
      `${model.modelName} does not publish a cached input price, so caching savings are unavailable.`
    );
  }
  if (status === "not-applicable") {
    return "Repeated input prefix share is 0%, so no prompt caching savings apply.";
  }
  return `Applies ${model.modelName}'s official cached input rate ($${model.cachedInputPer1M}/1M vs $${model.inputPer1M}/1M) to ${repeatedPrefixPercent}% repeated prefix tokens, saving ${formatCurrency(savings)}/mo.`;
}

function buildBatchExplanation(
  model: ModelPricingRecord,
  status: ModelUsageBreakdown["batchStatus"],
  batchWaitPercent: number,
  savings: number
): string {
  if (status === "unavailable") {
    return (
      model.pricingNote ??
      `${model.modelName} does not support a native 24-hour Batch API, so batch savings are unavailable.`
    );
  }
  if (status === "not-applicable") {
    return "0% of requests can wait up to 24 hours, so all traffic uses real-time pricing.";
  }
  return `Applies ${model.modelName}'s Batch API pricing to ${batchWaitPercent}% deferrable requests (without double-discounting cached input tokens), saving ${formatCurrency(savings)}/mo.`;
}

export function analyzeWorkload(
  workload: WorkloadInput,
  options: CostEngineOptions = {}
): WorkloadCostBreakdown {
  if (!workload.provider || !workload.modelId) {
    throw new Error("Workload must specify both provider and modelId.");
  }
  if (!workload.taskType || !workload.qualityRequirement) {
    throw new Error(
      "Workload must specify both taskType and qualityRequirement."
    );
  }

  const taskType: TaskType = workload.taskType;
  const qualityRequirement: QualityRequirement = workload.qualityRequirement;
  const pricingCatalog = options.pricingCatalog ?? MODEL_PRICING_CATALOG;
  const routingPercentByTask =
    options.routingPercentByTask ?? DEFAULT_ROUTING_PERCENT_BY_TASK;
  const meterlineDiscountRate =
    options.meterlineDiscountRate ?? METERLINE_COMMITTED_DISCOUNT_RATE;

  const currentModel = getModelPricing(workload.modelId, pricingCatalog);
  if (!currentModel || currentModel.providerId !== workload.provider) {
    throw new Error(
      `Pricing data not found for provider "${workload.provider}" and model "${workload.modelId}".`
    );
  }

  const monthlyRequests = parseFiniteNumber(
    workload.monthlyRequests,
    "monthlyRequests"
  );
  const avgInputTokens = parseFiniteNumber(
    workload.avgInputTokens,
    "avgInputTokens"
  );
  const avgOutputTokens = parseFiniteNumber(
    workload.avgOutputTokens,
    "avgOutputTokens"
  );
  const repeatedPrefixPercent = parseFiniteNumber(
    workload.repeatedPrefixPercent,
    "repeatedPrefixPercent"
  );
  const batchWaitPercent = parseFiniteNumber(
    workload.batchWaitPercent,
    "batchWaitPercent"
  );

  if (monthlyRequests <= 0) {
    throw new Error("monthlyRequests must be greater than 0.");
  }
  if (avgInputTokens < 0 || avgOutputTokens < 0) {
    throw new Error("Token counts cannot be negative.");
  }
  if (
    repeatedPrefixPercent < 0 ||
    repeatedPrefixPercent > 100 ||
    batchWaitPercent < 0 ||
    batchWaitPercent > 100
  ) {
    throw new Error("Percentages must be between 0 and 100.");
  }

  const monthlyInputTokens = monthlyRequests * avgInputTokens;
  const monthlyOutputTokens = monthlyRequests * avgOutputTokens;

  // Step 1: Current list-price cost
  const currentCost = calculateTokenCost(
    monthlyInputTokens,
    monthlyOutputTokens,
    currentModel.inputPer1M,
    currentModel.outputPer1M
  );
  const currentMonthlyCost = currentCost.totalCost;

  // Step 2: Model downgrade (strictly respecting qualityRequirement & suitableTasks)
  const eligibleModels = getEligibleModels(
    workload.taskType,
    workload.qualityRequirement,
    pricingCatalog
  );
  let recommendedModel = currentModel;
  let costAfterDowngrade = currentMonthlyCost;

  for (const candidate of eligibleModels) {
    const candidateCost = calculateTokenCost(
      monthlyInputTokens,
      monthlyOutputTokens,
      candidate.inputPer1M,
      candidate.outputPer1M
    ).totalCost;
    if (candidateCost < costAfterDowngrade) {
      recommendedModel = candidate;
      costAfterDowngrade = candidateCost;
    }
  }

  const downgradeSavings = currentMonthlyCost - costAfterDowngrade;
  const downgrade: OptimizationStepDetail =
    recommendedModel.modelId !== currentModel.modelId
      ? {
          status: "applied",
          savings: downgradeSavings,
          explanation: `Switch from ${currentModel.modelName} (${formatCurrency(currentMonthlyCost)}/mo) to ${recommendedModel.modelName} (${formatCurrency(costAfterDowngrade)}/mo) within your "${workload.qualityRequirement}" bar, saving ${formatCurrency(downgradeSavings)}/mo.`,
        }
      : {
          status: "not-applicable",
          savings: 0,
          explanation:
            workload.qualityRequirement === "must-stay-frontier"
              ? `${currentModel.modelName} is kept because no cheaper frontier flagship model lowers your cost while preserving frontier quality.`
              : `${currentModel.modelName} is already the lowest-cost eligible option for this task and quality requirement.`,
        };

  // Steps 3 & 4: Prompt caching & 24h batch pricing on the recommendedModel
  const recommendedUsage = calculateModelUsageBreakdown(
    recommendedModel,
    monthlyInputTokens,
    monthlyOutputTokens,
    repeatedPrefixPercent,
    batchWaitPercent
  );

  const cachingSavings = recommendedUsage.cachingSavings;
  const costAfterCaching = costAfterDowngrade - cachingSavings;
  const caching: OptimizationStepDetail = {
    status: recommendedUsage.cachingStatus,
    savings: cachingSavings,
    explanation: buildCachingExplanation(
      recommendedModel,
      recommendedUsage.cachingStatus,
      repeatedPrefixPercent,
      cachingSavings
    ),
  };

  const batchSavings = recommendedUsage.batchSavings;
  const costAfterBatch = costAfterCaching - batchSavings;
  const batch: OptimizationStepDetail = {
    status: recommendedUsage.batchStatus,
    savings: batchSavings,
    explanation: buildBatchExplanation(
      recommendedModel,
      recommendedUsage.batchStatus,
      batchWaitPercent,
      batchSavings
    ),
  };

  // Step 5: Model routing on eligible remaining traffic
  const configuredRoutingPercent =
    options.routingPercentOverride !== undefined
      ? Math.min(100, Math.max(0, options.routingPercentOverride))
      : routingPercentByTask[workload.taskType];

  let routing: RoutingBreakdown = {
    status: "not-applicable",
    savings: 0,
    primaryModelId: recommendedModel.modelId,
    primaryModelName: recommendedModel.modelName,
    primaryTrafficPercent: 100,
    routedModelId: null,
    routedModelName: null,
    routedTrafficPercent: 0,
    explanation:
      workload.qualityRequirement === "must-stay-frontier"
        ? "Model routing is skipped because Must Stay Frontier keeps 100% of traffic on flagship models."
        : `${recommendedModel.modelName} is already in the smallest tier, so routing to a smaller model adds no further savings.`,
  };

  let eligibleMeterlineListPriceCost =
    recommendedUsage.eligibleMeterlineListPriceCost;

  if (
    workload.qualityRequirement !== "must-stay-frontier" &&
    recommendedModel.tier !== "smallest" &&
    configuredRoutingPercent > 0
  ) {
    const smallerCandidates = pricingCatalog.filter(
      (candidate) =>
        candidate.tier === "smallest" &&
        candidate.suitableTasks.includes(taskType)
    );

    let bestTarget: ModelPricingRecord | null = null;
    let bestTargetUsage: ModelUsageBreakdown | null = null;

    for (const candidate of smallerCandidates) {
      const candidateUsage = calculateModelUsageBreakdown(
        candidate,
        monthlyInputTokens,
        monthlyOutputTokens,
        repeatedPrefixPercent,
        batchWaitPercent
      );
      if (
        candidateUsage.effectiveCost < recommendedUsage.effectiveCost &&
        (bestTargetUsage === null ||
          candidateUsage.effectiveCost < bestTargetUsage.effectiveCost)
      ) {
        bestTarget = candidate;
        bestTargetUsage = candidateUsage;
      }
    }

    if (bestTarget && bestTargetUsage) {
      const routedShare = configuredRoutingPercent / 100;
      const primaryShare = 1 - routedShare;
      const routingSavings =
        (recommendedUsage.effectiveCost - bestTargetUsage.effectiveCost) *
        routedShare;

      eligibleMeterlineListPriceCost =
        primaryShare * recommendedUsage.eligibleMeterlineListPriceCost +
        routedShare * bestTargetUsage.eligibleMeterlineListPriceCost;

      routing = {
        status: "applied",
        savings: routingSavings,
        primaryModelId: recommendedModel.modelId,
        primaryModelName: recommendedModel.modelName,
        primaryTrafficPercent: 100 - configuredRoutingPercent,
        routedModelId: bestTarget.modelId,
        routedModelName: bestTarget.modelName,
        routedTrafficPercent: configuredRoutingPercent,
        explanation: `Routes an assumed ${configuredRoutingPercent}% of easier requests to ${bestTarget.modelName} while keeping ${100 - configuredRoutingPercent}% of complex traffic on ${recommendedModel.modelName}, saving ${formatCurrency(routingSavings)}/mo.`,
      };
    } else {
      routing = {
        ...routing,
        explanation:
          "No suitable smaller model lowers the post-cache/batch cost for this task type.",
      };
    }
  }

  const costAfterRouting = costAfterBatch - routing.savings;

  // Step 6: Meterline 20% committed capacity discount on eligible standard list-price usage
  const meterlineSavings =
    eligibleMeterlineListPriceCost * meterlineDiscountRate;
  const meterline = {
    status:
      meterlineSavings > 0
        ? ("applied" as const)
        : ("not-applicable" as const),
    discountRate: meterlineDiscountRate,
    eligibleListPriceCost: eligibleMeterlineListPriceCost,
    savings: meterlineSavings,
    explanation:
      meterlineSavings > 0
        ? `Applies Meterline's flat ${Math.round(meterlineDiscountRate * 100)}% committed-capacity discount strictly to ${formatCurrency(eligibleMeterlineListPriceCost)}/mo of remaining standard list-price usage (excluding provider-cached and batch-discounted tokens), saving ${formatCurrency(meterlineSavings)}/mo.`
        : "All usage already receives provider-level cache or batch discounts, leaving $0.00 of standard list-price usage for Meterline's list-price discount.",
  };

  const optimizedMonthlyCost = Math.max(0, costAfterRouting - meterlineSavings);
  const monthlySavings = currentMonthlyCost - optimizedMonthlyCost;
  const annualSavings = monthlySavings * 12;
  const savingsPercentage =
    currentMonthlyCost > 0 ? (monthlySavings / currentMonthlyCost) * 100 : 0;

  const recommendationSummary =
    recommendedModel.modelId !== currentModel.modelId
      ? `Move from ${currentModel.modelName} to ${recommendedModel.modelName} and combine eligible caching, batch, routing, and Meterline committed capacity to save ${formatCurrency(monthlySavings)}/mo.`
      : monthlySavings > 0
        ? `Keep ${currentModel.modelName} as the primary model and capture ${formatCurrency(monthlySavings)}/mo from eligible caching, batch, routing, and Meterline discounts.`
        : `${currentModel.modelName} is already optimal for your workload settings.`;

  return {
    workloadId: workload.id,
    workloadName: workload.name.trim(),
    taskType,
    qualityRequirement,
    monthlyRequests,
    monthlyInputTokens,
    monthlyOutputTokens,
    currentProviderId: currentModel.providerId,
    currentProviderName: currentModel.providerName,
    currentModelId: currentModel.modelId,
    currentModelName: currentModel.modelName,
    currentTier: currentModel.tier,
    currentInputCost: currentCost.inputCost,
    currentOutputCost: currentCost.outputCost,
    currentMonthlyCost,
    recommendedProviderId: recommendedModel.providerId,
    recommendedProviderName: recommendedModel.providerName,
    recommendedModelId: recommendedModel.modelId,
    recommendedModelName: recommendedModel.modelName,
    recommendedTier: recommendedModel.tier,
    costAfterDowngrade,
    costAfterCaching,
    costAfterBatch,
    costAfterRouting,
    optimizedMonthlyCost,
    monthlySavings,
    annualSavings,
    savingsPercentage,
    downgrade,
    caching,
    batch,
    routing,
    meterline,
    recommendationSummary,
    topModelOptions: buildTopModelOptions(
      currentModel,
      workload.taskType,
      workload.qualityRequirement,
      monthlyInputTokens,
      monthlyOutputTokens,
      pricingCatalog
    ),
  };
}

export function analyzeWorkloads(
  workloads: readonly WorkloadInput[],
  options: CostEngineOptions = {}
): CostAnalysisResult {
  const breakdowns = workloads.map((workload) =>
    analyzeWorkload(workload, options)
  );

  let totalCurrentMonthlyCost = 0;
  let totalOptimizedMonthlyCost = 0;
  let downgrade = 0;
  let caching = 0;
  let batch = 0;
  let routing = 0;
  let meterline = 0;

  for (const item of breakdowns) {
    totalCurrentMonthlyCost += item.currentMonthlyCost;
    totalOptimizedMonthlyCost += item.optimizedMonthlyCost;
    downgrade += item.downgrade.savings;
    caching += item.caching.savings;
    batch += item.batch.savings;
    routing += item.routing.savings;
    meterline += item.meterline.savings;
  }

  const totalMonthlySavings =
    totalCurrentMonthlyCost - totalOptimizedMonthlyCost;
  const totalAnnualSavings = totalMonthlySavings * 12;
  const savingsPercentage =
    totalCurrentMonthlyCost > 0
      ? (totalMonthlySavings / totalCurrentMonthlyCost) * 100
      : 0;

  return {
    totalCurrentMonthlyCost,
    totalOptimizedMonthlyCost,
    totalMonthlySavings,
    totalAnnualSavings,
    savingsPercentage,
    savingsByLever: {
      downgrade,
      caching,
      batch,
      routing,
      meterline,
    },
    workloads: breakdowns,
  };
}

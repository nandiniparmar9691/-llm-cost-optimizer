import type {
  ModelTier,
  ProviderId,
  QualityRequirement,
  TaskType,
} from "./workload.ts";

export type OptimizationStatus = "applied" | "unavailable" | "not-applicable";

export interface ModelPricingRecord {
  providerId: ProviderId;
  providerName: string;
  modelId: string;
  modelName: string;
  tier: ModelTier;
  /** Standard input price in USD per 1,000,000 tokens. */
  inputPer1M: number;
  /** Standard output price in USD per 1,000,000 tokens. */
  outputPer1M: number;
  /** Official cached input read price in USD per 1,000,000 tokens, or null if unsupported. */
  cachedInputPer1M: number | null;
  /** Official 24h batch input price in USD per 1,000,000 tokens, or null if unsupported. */
  batchInputPer1M: number | null;
  /** Official 24h batch output price in USD per 1,000,000 tokens, or null if unsupported. */
  batchOutputPer1M: number | null;
  /** Task types this model is reliably suited for based on benchmarks and provider docs. */
  suitableTasks: readonly TaskType[];
  /** Evidence and notes supporting the model's quality tier placement. */
  tierEvidence: string;
  /** Official provider pricing page URL. */
  pricingSourceUrl: string;
  /** ISO date when pricing was last checked. */
  lastChecked: string;
  /** Optional note about caching/batch support or provider billing nuances. */
  pricingNote?: string;
}

export interface CostEngineOptions {
  /**
   * Optional override for the percentage of easy requests (0-100) routed to a smaller model.
   * When omitted, the task-specific documented assumption is used.
   */
  routingPercentOverride?: number;
  /**
   * Optional dynamic pricing catalog fetched from GET /api/pricing.
   * Defaults to the verified fallback catalog when omitted.
   */
  pricingCatalog?: readonly ModelPricingRecord[];
  /**
   * Optional routing share assumptions served by the backend.
   */
  routingPercentByTask?: Readonly<Record<TaskType, number>>;
  /**
   * Optional Meterline committed discount rate (defaults to 0.2).
   */
  meterlineDiscountRate?: number;
}

export interface OptimizationStepDetail {
  status: OptimizationStatus;
  savings: number;
  explanation: string;
}

export interface RoutingBreakdown {
  status: OptimizationStatus;
  savings: number;
  primaryModelId: string;
  primaryModelName: string;
  primaryTrafficPercent: number;
  routedModelId: string | null;
  routedModelName: string | null;
  routedTrafficPercent: number;
  explanation: string;
}

export interface MeterlineDiscountDetail {
  status: OptimizationStatus;
  discountRate: number;
  eligibleListPriceCost: number;
  savings: number;
  explanation: string;
}

export interface ModelComparisonOption {
  providerId: ProviderId;
  providerName: string;
  modelId: string;
  modelName: string;
  tier: ModelTier;
  monthlyListCost: number;
  advantages: string;
  tradeOff: string;
}

export interface WorkloadCostBreakdown {
  workloadId: string;
  workloadName: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  monthlyRequests: number;
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  currentProviderId: ProviderId;
  currentProviderName: string;
  currentModelId: string;
  currentModelName: string;
  currentTier: ModelTier;
  currentInputCost: number;
  currentOutputCost: number;
  currentMonthlyCost: number;
  recommendedProviderId: ProviderId;
  recommendedProviderName: string;
  recommendedModelId: string;
  recommendedModelName: string;
  recommendedTier: ModelTier;
  costAfterDowngrade: number;
  costAfterCaching: number;
  costAfterBatch: number;
  costAfterRouting: number;
  optimizedMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercentage: number;
  downgrade: OptimizationStepDetail;
  caching: OptimizationStepDetail;
  batch: OptimizationStepDetail;
  routing: RoutingBreakdown;
  meterline: MeterlineDiscountDetail;
  recommendationSummary: string;
  topModelOptions: readonly ModelComparisonOption[];
}

export interface SavingsByLever {
  downgrade: number;
  caching: number;
  batch: number;
  routing: number;
  meterline: number;
}

export interface CostAnalysisResult {
  totalCurrentMonthlyCost: number;
  totalOptimizedMonthlyCost: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsPercentage: number;
  savingsByLever: SavingsByLever;
  workloads: readonly WorkloadCostBreakdown[];
}

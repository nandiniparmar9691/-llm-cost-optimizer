export type OptimizationStatus = "applied" | "unavailable" | "not-applicable";

export type ModelTier = "flagship" | "mid-tier" | "smallest";

export type TaskType =
  | "chat"
  | "classification"
  | "summarisation"
  | "code-generation"
  | "rag-qa"
  | "agentic";

export type QualityRequirement =
  | "must-stay-frontier"
  | "good-enough"
  | "cheapest-that-works";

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
  providerId: string;
  providerName: string;
  modelId: string;
  modelName: string;
  tier: ModelTier;
  monthlyListCost: number;
  advantages: string;
  tradeOff: string;
}

export interface PublicWorkloadSummary {
  workloadId: string;
  workloadName: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  monthlyRequests: number;
  monthlyInputTokens: number;
  monthlyOutputTokens: number;
  currentProviderId: string;
  currentProviderName: string;
  currentModelId: string;
  currentModelName: string;
  currentTier: ModelTier;
  currentInputCost: number;
  currentOutputCost: number;
  currentMonthlyCost: number;
  recommendedProviderId: string;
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

export interface CreatePublicReportInput {
  totalCurrentMonthlyCost: number;
  totalOptimizedMonthlyCost: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsPercentage: number;
  savingsByLever: SavingsByLever;
  workloads: readonly PublicWorkloadSummary[];
  pricingLastUpdated: string | null;
}

/**
 * Strictly sanitized public report shape — never contains email,
 * company name, role, spend band, or lead database identifiers.
 */
export interface PublicReportData {
  slug: string;
  createdAt: string;
  pricingLastUpdated: string | null;
  totalCurrentMonthlyCost: number;
  totalOptimizedMonthlyCost: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsPercentage: number;
  savingsByLever: SavingsByLever;
  workloads: readonly PublicWorkloadSummary[];
}

export interface CreatePublicReportResponse {
  ok: true;
  slug: string;
  reportUrl: string;
  ogImageUrl: string;
  report: PublicReportData;
}

export interface GetPublicReportResponse {
  ok: true;
  report: PublicReportData;
  reportUrl: string;
  ogImageUrl: string;
}

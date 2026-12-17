import type {
  ProviderId,
  QualityRequirement,
  TaskType,
} from "./intake.ts";

export type ModelTier = "flagship" | "mid-tier" | "smallest";

export type { ProviderId, QualityRequirement, TaskType };

export type PriceSource = "openrouter-live" | "verified-fallback";

export type CatalogCacheSource = "openrouter" | "cache" | "verified-fallback";

export type OpenRouterPriceStrategy = "standard" | "time-peak";

export interface OpenRouterPricingOverrideRaw {
  utc_days?: unknown;
  utc_start?: unknown;
  utc_end?: unknown;
  min_prompt_tokens?: unknown;
  prompt?: unknown;
  completion?: unknown;
  input_cache_read?: unknown;
}

export interface OpenRouterRawModel {
  id?: unknown;
  name?: unknown;
  context_length?: unknown;
  pricing?: {
    prompt?: unknown;
    completion?: unknown;
    input_cache_read?: unknown;
    overrides?: unknown;
  };
}

export interface ParsedOpenRouterModel {
  id: string;
  name: string;
  provider: string;
  inputPer1M: number;
  outputPer1M: number;
  peakInputPer1M: number;
  peakOutputPer1M: number;
  cachedInputPer1M: number | null;
  contextLength: number | null;
}

export interface HybridProviderConfig {
  id: ProviderId;
  name: string;
  description: string;
  officialPricingUrl: string;
  pricingFeatures: readonly string[];
}

export interface HybridModelConfig {
  providerId: ProviderId;
  providerName: string;
  modelId: string;
  modelName: string;
  tier: ModelTier;
  tierLabel: string;
  summary: string;
  openRouterIds: readonly string[];
  openRouterPriceStrategy: OpenRouterPriceStrategy;
  verifiedInputPer1M: number;
  verifiedOutputPer1M: number;
  cachedInputPer1M: number | null;
  batchInputPer1M: number | null;
  batchOutputPer1M: number | null;
  suitableTasks: readonly TaskType[];
  tierEvidence: string;
  pricingFeatures: readonly string[];
  pricingSourceUrl: string;
  lastChecked: string;
  pricingNote?: string;
}

export interface DynamicModelPricingRecord {
  providerId: ProviderId;
  providerName: string;
  modelId: string;
  modelName: string;
  tier: ModelTier;
  tierLabel: string;
  summary: string;
  inputPer1M: number;
  outputPer1M: number;
  cachedInputPer1M: number | null;
  cachingAvailable: boolean;
  batchInputPer1M: number | null;
  batchOutputPer1M: number | null;
  batchAvailable: boolean;
  suitableTasks: readonly TaskType[];
  tierEvidence: string;
  pricingFeatures: readonly string[];
  pricingSourceUrl: string;
  lastChecked: string;
  verificationDate: string;
  pricingNote?: string;
  openRouterId: string | null;
  openRouterName: string | null;
  openRouterProvider: string | null;
  priceSource: PriceSource;
}

export interface ProviderModelOption {
  id: string;
  name: string;
  tier: ModelTier;
  tierLabel: string;
  summary: string;
  inputPer1M: number;
  outputPer1M: number;
  cachedInputPer1M: number | null;
  cachingAvailable: boolean;
  batchInputPer1M: number | null;
  batchOutputPer1M: number | null;
  batchAvailable: boolean;
  suitableTasks: readonly TaskType[];
  pricingFeatures: readonly string[];
  pricingSourceUrl: string;
  lastChecked: string;
  priceSource: PriceSource;
}

export interface ProviderCatalogEntry {
  id: ProviderId;
  name: string;
  description: string;
  officialPricingUrl: string;
  pricingFeatures: readonly string[];
  models: readonly ProviderModelOption[];
}

export interface PricingMetadata {
  source: CatalogCacheSource;
  stale: boolean;
  staleReason: string | null;
  lastUpdated: string;
  verifiedDate: string;
  cacheTtlMs: number;
  nextRefreshAt: string | null;
  openRouterMatchedCount: number;
  totalModels: number;
}

export interface RoutingAssumptionsConfig {
  meterlineCommittedDiscountRate: number;
  defaultRoutingPercentByTask: Readonly<Record<TaskType, number>>;
}

export interface PricingApiResponse {
  ok: true;
  providers: readonly ProviderCatalogEntry[];
  models: readonly DynamicModelPricingRecord[];
  routingAssumptions: RoutingAssumptionsConfig;
  lastUpdated: string;
  stale: boolean;
  metadata: PricingMetadata;
}

import type { ModelPricingRecord } from "./cost.ts";
import type {
  ModelOption,
  ModelTier,
  ProviderConfig,
  ProviderId,
  TaskType,
} from "./workload.ts";

export type PriceSource = "openrouter-live" | "verified-fallback";

export type CatalogCacheSource = "openrouter" | "cache" | "verified-fallback";

export interface EnrichedModelPricingRecord extends ModelPricingRecord {
  tierLabel: string;
  summary: string;
  cachingAvailable: boolean;
  batchAvailable: boolean;
  pricingFeatures: readonly string[];
  verificationDate: string;
  openRouterId: string | null;
  openRouterName: string | null;
  openRouterProvider: string | null;
  priceSource: PriceSource;
}

export interface ProviderModelOption extends ModelOption {
  tier: ModelTier;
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

export interface ProviderCatalogEntry extends ProviderConfig {
  id: ProviderId;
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
  models: readonly EnrichedModelPricingRecord[];
  routingAssumptions: RoutingAssumptionsConfig;
  lastUpdated: string;
  stale: boolean;
  metadata: PricingMetadata;
}

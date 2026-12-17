import {
  FALLBACK_PROVIDERS,
  TIER_LABELS,
  buildProvidersFromPricing,
} from "../data/models.ts";
import {
  DEFAULT_ROUTING_PERCENT_BY_TASK,
  METERLINE_COMMITTED_DISCOUNT_RATE,
  MODEL_PRICING_CATALOG,
} from "../data/pricing.ts";
import type {
  EnrichedModelPricingRecord,
  PricingApiResponse,
  ProviderCatalogEntry,
  ProviderModelOption,
} from "../types/pricing.ts";
import type { ProviderConfig } from "../types/workload.ts";

const API_BASE_URL =
  (
    import.meta as { env?: { VITE_API_BASE_URL?: string } }
  ).env?.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "";

export const PRICING_SNAPSHOT_STORAGE_KEY =
  "llm-cost-optimizer:pricing-snapshot:v1";

export class PricingApiError extends Error {
  readonly code: string;

  constructor(message: string, code = "PRICING_FETCH_FAILED") {
    super(message);
    this.code = code;
  }
}

function isValidPricingModel(item: unknown): item is EnrichedModelPricingRecord {
  if (typeof item !== "object" || item === null) return false;
  const candidate = item as Partial<EnrichedModelPricingRecord>;
  return (
    typeof candidate.providerId === "string" &&
    typeof candidate.providerName === "string" &&
    typeof candidate.modelId === "string" &&
    typeof candidate.modelName === "string" &&
    (candidate.tier === "flagship" ||
      candidate.tier === "mid-tier" ||
      candidate.tier === "smallest") &&
    typeof candidate.inputPer1M === "number" &&
    Number.isFinite(candidate.inputPer1M) &&
    candidate.inputPer1M >= 0 &&
    typeof candidate.outputPer1M === "number" &&
    Number.isFinite(candidate.outputPer1M) &&
    candidate.outputPer1M >= 0 &&
    Array.isArray(candidate.suitableTasks)
  );
}

export function isValidPricingApiResponse(
  payload: unknown
): payload is PricingApiResponse {
  if (typeof payload !== "object" || payload === null) return false;
  const record = payload as Partial<PricingApiResponse>;
  return (
    record.ok === true &&
    Array.isArray(record.providers) &&
    record.providers.length > 0 &&
    Array.isArray(record.models) &&
    record.models.length > 0 &&
    record.models.every(isValidPricingModel) &&
    typeof record.lastUpdated === "string" &&
    typeof record.metadata === "object" &&
    record.metadata !== null
  );
}

export function savePricingSnapshotToStorage(data: PricingApiResponse): void {
  if (typeof window === "undefined") return;
  try {
    const existingRaw = window.localStorage.getItem(PRICING_SNAPSHOT_STORAGE_KEY);
    if (existingRaw && data.stale) {
      const existing = JSON.parse(existingRaw) as unknown;
      if (isValidPricingApiResponse(existing) && !existing.stale) {
        // Keep the fresher non-stale OpenRouter snapshot if the backend restarted into stale fallback
        return;
      }
    }
    window.localStorage.setItem(
      PRICING_SNAPSHOT_STORAGE_KEY,
      JSON.stringify(data)
    );
  } catch {
    // Ignore localStorage quota or private-browsing errors safely
  }
}

export function loadLastVerifiedPricingFromStorage(): PricingApiResponse | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PRICING_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidPricingApiResponse(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function getLastKnownProvidersForStorage(): readonly ProviderConfig[] {
  const snapshot = loadLastVerifiedPricingFromStorage();
  if (snapshot) {
    return snapshot.providers;
  }
  return FALLBACK_PROVIDERS;
}

export function buildVerifiedFallbackPricingResponse(
  reason = "Pricing API is temporarily unavailable; using verified offline fallback pricing."
): PricingApiResponse {
  const models: EnrichedModelPricingRecord[] = MODEL_PRICING_CATALOG.map(
    (record) => ({
      ...record,
      tierLabel: TIER_LABELS[record.tier],
      summary: record.tierEvidence,
      cachingAvailable: record.cachedInputPer1M !== null,
      batchAvailable:
        record.batchInputPer1M !== null && record.batchOutputPer1M !== null,
      pricingFeatures: [],
      verificationDate: record.lastChecked,
      openRouterId: null,
      openRouterName: null,
      openRouterProvider: null,
      priceSource: "verified-fallback",
    })
  );

  const baseProviders = buildProvidersFromPricing(MODEL_PRICING_CATALOG);
  const providers: ProviderCatalogEntry[] = baseProviders.map((provider) => {
    const providerModels = models.filter((m) => m.providerId === provider.id);
    const modelOptions: ProviderModelOption[] = providerModels.map((m) => ({
      id: m.modelId,
      name: m.modelName,
      tier: m.tier,
      tierLabel: m.tierLabel,
      summary: m.summary,
      inputPer1M: m.inputPer1M,
      outputPer1M: m.outputPer1M,
      cachedInputPer1M: m.cachedInputPer1M,
      cachingAvailable: m.cachingAvailable,
      batchInputPer1M: m.batchInputPer1M,
      batchOutputPer1M: m.batchOutputPer1M,
      batchAvailable: m.batchAvailable,
      suitableTasks: m.suitableTasks,
      pricingFeatures: m.pricingFeatures,
      pricingSourceUrl: m.pricingSourceUrl,
      lastChecked: m.lastChecked,
      priceSource: m.priceSource,
    }));

    return {
      id: provider.id,
      name: provider.name,
      description: provider.description,
      officialPricingUrl: providerModels[0]?.pricingSourceUrl ?? "",
      pricingFeatures: [],
      models: modelOptions,
    };
  });

  const lastChecked = models[0]?.lastChecked ?? "2026-12-18";

  return {
    ok: true,
    providers,
    models,
    routingAssumptions: {
      meterlineCommittedDiscountRate: METERLINE_COMMITTED_DISCOUNT_RATE,
      defaultRoutingPercentByTask: DEFAULT_ROUTING_PERCENT_BY_TASK,
    },
    lastUpdated: `${lastChecked}T00:00:00.000Z`,
    stale: true,
    metadata: {
      source: "verified-fallback",
      stale: true,
      staleReason: reason,
      lastUpdated: `${lastChecked}T00:00:00.000Z`,
      verifiedDate: lastChecked,
      cacheTtlMs: 3_600_000,
      nextRefreshAt: null,
      openRouterMatchedCount: 0,
      totalModels: models.length,
    },
  };
}

export async function fetchPricingCatalog(): Promise<PricingApiResponse> {
  const endpoint = `${API_BASE_URL}/api/pricing`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new PricingApiError(
        "The pricing API timed out. Using last available verified pricing data.",
        "PRICING_TIMEOUT"
      );
    }
    throw new PricingApiError(
      "Could not reach the backend pricing API. Using last available verified pricing data.",
      "PRICING_NETWORK_ERROR"
    );
  }

  if (!response.ok) {
    throw new PricingApiError(
      `Pricing API returned HTTP ${response.status}. Using last available verified pricing data.`,
      "PRICING_HTTP_ERROR"
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new PricingApiError(
      "Pricing API returned invalid JSON. Using last available verified pricing data.",
      "PRICING_INVALID_JSON"
    );
  }

  if (!isValidPricingApiResponse(payload)) {
    throw new PricingApiError(
      "Pricing API returned an unexpected payload. Using last available verified pricing data.",
      "PRICING_INVALID_SHAPE"
    );
  }

  return payload;
}

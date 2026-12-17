import {
  HYBRID_MODEL_CONFIGS,
  HYBRID_PROVIDER_CONFIGS,
  PRICING_VERIFICATION_DATE,
  ROUTING_ASSUMPTIONS,
} from "../config/pricingConfig.ts";
import type {
  DynamicModelPricingRecord,
  HybridModelConfig,
  OpenRouterPricingOverrideRaw,
  OpenRouterRawModel,
  ParsedOpenRouterModel,
  PricingApiResponse,
  ProviderCatalogEntry,
  ProviderId,
  ProviderModelOption,
} from "../types/pricing.ts";

const DEFAULT_OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
const DEFAULT_TIMEOUT_MS = 10_000;
const DEFAULT_CACHE_TTL_MS = 3_600_000; // 1 hour
const DEFAULT_RETRY_COOLDOWN_MS = 60_000; // 1 minute

export type FetchLike = (
  input: string,
  init?: RequestInit
) => Promise<Response>;

export interface PricingServiceOptions {
  openRouterUrl?: string;
  apiKey?: string;
  timeoutMs?: number;
  cacheTtlMs?: number;
  retryCooldownMs?: number;
  fetchImpl?: FetchLike;
  now?: () => number;
}

interface CachedPricingSnapshot {
  response: PricingApiResponse;
  fetchedAtMs: number;
  isLiveVerified: boolean;
}

function parsePositiveIntEnv(
  rawValue: string | undefined,
  fallback: number
): number {
  if (!rawValue) return fallback;
  const parsed = Number(rawValue.trim());
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export function roundPricePer1M(value: number): number {
  return Math.round(value * 1_000_000) / 1_000_000;
}

/**
 * Converts OpenRouter's USD-per-token string/number into USD-per-1M-tokens.
 * Rejects missing, non-finite, or negative values (e.g. "-1" dynamic router sentinels).
 */
export function parsePerTokenPriceToPer1M(rawValue: unknown): number | null {
  if (rawValue === null || rawValue === undefined) {
    return null;
  }

  let parsed: number;
  if (typeof rawValue === "number") {
    parsed = rawValue;
  } else if (typeof rawValue === "string") {
    const trimmed = rawValue.trim();
    if (trimmed === "") {
      return null;
    }
    parsed = Number(trimmed);
  } else {
    return null;
  }

  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }

  return roundPricePer1M(parsed * 1_000_000);
}

export function extractOpenRouterProvider(modelId: string): string {
  const normalized = modelId.replace(/^~/, "").trim();
  const slashIndex = normalized.indexOf("/");
  if (slashIndex <= 0) {
    return "unknown";
  }
  return normalized.slice(0, slashIndex).toLowerCase();
}

function isTimeWindowOverride(override: OpenRouterPricingOverrideRaw): boolean {
  const hasMinPromptTokens =
    override.min_prompt_tokens !== undefined &&
    override.min_prompt_tokens !== null;
  if (hasMinPromptTokens) {
    return false;
  }
  return (
    override.utc_start !== undefined ||
    override.utc_end !== undefined ||
    override.utc_days !== undefined
  );
}

export function parseOpenRouterModel(
  raw: unknown
): ParsedOpenRouterModel | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return null;
  }

  const candidate = raw as OpenRouterRawModel;
  if (typeof candidate.id !== "string" || candidate.id.trim() === "") {
    return null;
  }
  if (typeof candidate.name !== "string" || candidate.name.trim() === "") {
    return null;
  }

  const pricing = candidate.pricing;
  if (typeof pricing !== "object" || pricing === null || Array.isArray(pricing)) {
    return null;
  }

  const inputPer1M = parsePerTokenPriceToPer1M(pricing.prompt);
  const outputPer1M = parsePerTokenPriceToPer1M(pricing.completion);
  if (inputPer1M === null || outputPer1M === null) {
    return null;
  }

  const cachedInputPer1M = parsePerTokenPriceToPer1M(pricing.input_cache_read);

  let peakInputPer1M = inputPer1M;
  let peakOutputPer1M = outputPer1M;

  if (Array.isArray(pricing.overrides)) {
    for (const item of pricing.overrides) {
      if (typeof item !== "object" || item === null || Array.isArray(item)) {
        continue;
      }
      const override = item as OpenRouterPricingOverrideRaw;
      if (!isTimeWindowOverride(override)) {
        continue;
      }
      const overrideInput = parsePerTokenPriceToPer1M(override.prompt);
      const overrideOutput = parsePerTokenPriceToPer1M(override.completion);
      if (overrideInput !== null && overrideInput > peakInputPer1M) {
        peakInputPer1M = overrideInput;
      }
      if (overrideOutput !== null && overrideOutput > peakOutputPer1M) {
        peakOutputPer1M = overrideOutput;
      }
    }
  }

  const contextLength =
    typeof candidate.context_length === "number" &&
    Number.isFinite(candidate.context_length) &&
    candidate.context_length > 0
      ? candidate.context_length
      : null;

  const id = candidate.id.trim();
  const name = candidate.name.trim();

  return {
    id,
    name,
    provider: extractOpenRouterProvider(id),
    inputPer1M,
    outputPer1M,
    peakInputPer1M,
    peakOutputPer1M,
    cachedInputPer1M,
    contextLength,
  };
}

export function parseOpenRouterResponse(
  payload: unknown
): ReadonlyMap<string, ParsedOpenRouterModel> {
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    throw new Error("OpenRouter API payload must be a JSON object.");
  }

  const data = (payload as { data?: unknown }).data;
  if (!Array.isArray(data)) {
    throw new Error("OpenRouter API payload is missing a valid data array.");
  }

  const modelsById = new Map<string, ParsedOpenRouterModel>();
  for (const rawModel of data) {
    const parsed = parseOpenRouterModel(rawModel);
    if (parsed) {
      modelsById.set(parsed.id.toLowerCase(), parsed);
    }
  }

  if (modelsById.size === 0) {
    throw new Error("OpenRouter API returned zero valid priced models.");
  }

  return modelsById;
}

function findMatchingOpenRouterModel(
  config: HybridModelConfig,
  openRouterModels: ReadonlyMap<string, ParsedOpenRouterModel> | null
): ParsedOpenRouterModel | null {
  if (!openRouterModels) {
    return null;
  }
  for (const candidateId of config.openRouterIds) {
    const match = openRouterModels.get(candidateId.toLowerCase());
    if (!match) {
      continue;
    }
    const candidateInput =
      config.openRouterPriceStrategy === "time-peak"
        ? match.peakInputPer1M
        : match.inputPer1M;
    const candidateOutput =
      config.openRouterPriceStrategy === "time-peak"
        ? match.peakOutputPer1M
        : match.outputPer1M;

    const expectsPositivePrice =
      config.verifiedInputPer1M > 0 && config.verifiedOutputPer1M > 0;
    if (
      expectsPositivePrice &&
      (candidateInput <= 0 || candidateOutput <= 0)
    ) {
      continue;
    }
    return match;
  }
  return null;
}

function buildDynamicModelRecord(
  config: HybridModelConfig,
  matched: ParsedOpenRouterModel | null,
  syncDateIso: string
): DynamicModelPricingRecord {
  const inputPer1M = matched
    ? config.openRouterPriceStrategy === "time-peak"
      ? matched.peakInputPer1M
      : matched.inputPer1M
    : config.verifiedInputPer1M;

  const outputPer1M = matched
    ? config.openRouterPriceStrategy === "time-peak"
      ? matched.peakOutputPer1M
      : matched.outputPer1M
    : config.verifiedOutputPer1M;

  const record: DynamicModelPricingRecord = {
    providerId: config.providerId,
    providerName: config.providerName,
    modelId: config.modelId,
    modelName: config.modelName,
    tier: config.tier,
    tierLabel: config.tierLabel,
    summary: config.summary,
    inputPer1M,
    outputPer1M,
    cachedInputPer1M: config.cachedInputPer1M,
    cachingAvailable: config.cachedInputPer1M !== null,
    batchInputPer1M: config.batchInputPer1M,
    batchOutputPer1M: config.batchOutputPer1M,
    batchAvailable:
      config.batchInputPer1M !== null && config.batchOutputPer1M !== null,
    suitableTasks: config.suitableTasks,
    tierEvidence: config.tierEvidence,
    pricingFeatures: config.pricingFeatures,
    pricingSourceUrl: config.pricingSourceUrl,
    lastChecked: matched ? syncDateIso.slice(0, 10) : config.lastChecked,
    verificationDate: config.lastChecked,
    openRouterId: matched ? matched.id : null,
    openRouterName: matched ? matched.name : null,
    openRouterProvider: matched ? matched.provider : null,
    priceSource: matched ? "openrouter-live" : "verified-fallback",
  };

  if (config.pricingNote !== undefined) {
    record.pricingNote = config.pricingNote;
  }

  return record;
}

function toProviderModelOption(
  record: DynamicModelPricingRecord
): ProviderModelOption {
  return {
    id: record.modelId,
    name: record.modelName,
    tier: record.tier,
    tierLabel: record.tierLabel,
    summary: record.summary,
    inputPer1M: record.inputPer1M,
    outputPer1M: record.outputPer1M,
    cachedInputPer1M: record.cachedInputPer1M,
    cachingAvailable: record.cachingAvailable,
    batchInputPer1M: record.batchInputPer1M,
    batchOutputPer1M: record.batchOutputPer1M,
    batchAvailable: record.batchAvailable,
    suitableTasks: record.suitableTasks,
    pricingFeatures: record.pricingFeatures,
    pricingSourceUrl: record.pricingSourceUrl,
    lastChecked: record.lastChecked,
    priceSource: record.priceSource,
  };
}

export function buildPricingCatalogResponse(params: {
  openRouterModels: ReadonlyMap<string, ParsedOpenRouterModel> | null;
  source: PricingApiResponse["metadata"]["source"];
  stale: boolean;
  staleReason: string | null;
  lastUpdated: string;
  cacheTtlMs: number;
  nextRefreshAt: string | null;
}): PricingApiResponse {
  const models: DynamicModelPricingRecord[] = [];
  const modelsByProvider: Record<ProviderId, ProviderModelOption[]> = {
    openai: [],
    anthropic: [],
    "google-gemini": [],
    mistral: [],
    deepseek: [],
    "open-weight": [],
  };

  let openRouterMatchedCount = 0;

  for (const config of HYBRID_MODEL_CONFIGS) {
    const matched = findMatchingOpenRouterModel(config, params.openRouterModels);
    if (matched) {
      openRouterMatchedCount += 1;
    }
    const record = buildDynamicModelRecord(config, matched, params.lastUpdated);
    models.push(record);
    modelsByProvider[record.providerId].push(toProviderModelOption(record));
  }

  const providers: ProviderCatalogEntry[] = HYBRID_PROVIDER_CONFIGS.map(
    (provider) => ({
      id: provider.id,
      name: provider.name,
      description: provider.description,
      officialPricingUrl: provider.officialPricingUrl,
      pricingFeatures: provider.pricingFeatures,
      models: modelsByProvider[provider.id],
    })
  );

  return {
    ok: true,
    providers,
    models,
    routingAssumptions: ROUTING_ASSUMPTIONS,
    lastUpdated: params.lastUpdated,
    stale: params.stale,
    metadata: {
      source: params.source,
      stale: params.stale,
      staleReason: params.staleReason,
      lastUpdated: params.lastUpdated,
      verifiedDate: PRICING_VERIFICATION_DATE,
      cacheTtlMs: params.cacheTtlMs,
      nextRefreshAt: params.nextRefreshAt,
      openRouterMatchedCount,
      totalModels: models.length,
    },
  };
}

function toSafeStaleReason(error: unknown): string {
  if (
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError")
  ) {
    return "OpenRouter pricing request timed out; using last verified pricing data.";
  }
  if (
    error instanceof Error &&
    error.message.includes("OpenRouter API")
  ) {
    return "OpenRouter returned an invalid pricing response; using last verified pricing data.";
  }
  return "OpenRouter pricing API is temporarily unavailable; using last verified pricing data.";
}

export class PricingService {
  private readonly openRouterUrl: string;
  private readonly apiKey: string;
  private readonly timeoutMs: number;
  private readonly cacheTtlMs: number;
  private readonly retryCooldownMs: number;
  private readonly fetchImpl: FetchLike;
  private readonly now: () => number;

  private cachedSnapshot: CachedPricingSnapshot | null = null;
  private inFlightRefresh: Promise<PricingApiResponse> | null = null;
  private lastFailureAtMs: number | null = null;
  private refreshIntervalTimer: ReturnType<typeof setInterval> | null = null;

  constructor(options: PricingServiceOptions = {}) {
    this.openRouterUrl =
      options.openRouterUrl?.trim() ||
      process.env.OPENROUTER_MODELS_URL?.trim() ||
      DEFAULT_OPENROUTER_MODELS_URL;
    this.apiKey =
      options.apiKey?.trim() ??
      process.env.OPENROUTER_API_KEY?.trim() ??
      "";
    this.timeoutMs =
      options.timeoutMs ??
      parsePositiveIntEnv(process.env.OPENROUTER_TIMEOUT_MS, DEFAULT_TIMEOUT_MS);
    this.cacheTtlMs =
      options.cacheTtlMs ??
      parsePositiveIntEnv(process.env.PRICING_CACHE_TTL_MS, DEFAULT_CACHE_TTL_MS);
    this.retryCooldownMs =
      options.retryCooldownMs ??
      parsePositiveIntEnv(
        process.env.PRICING_RETRY_COOLDOWN_MS,
        DEFAULT_RETRY_COOLDOWN_MS
      );
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.now = options.now ?? (() => Date.now());
  }

  async getPricing(
    options: { forceRefresh?: boolean } = {}
  ): Promise<PricingApiResponse> {
    const currentNow = this.now();
    const forceRefresh = options.forceRefresh === true;

    if (!forceRefresh && this.cachedSnapshot) {
      const ageMs = currentNow - this.cachedSnapshot.fetchedAtMs;
      if (this.cachedSnapshot.isLiveVerified && ageMs < this.cacheTtlMs) {
        const nextRefreshAt = new Date(
          this.cachedSnapshot.fetchedAtMs + this.cacheTtlMs
        ).toISOString();
        return {
          ...this.cachedSnapshot.response,
          stale: false,
          metadata: {
            ...this.cachedSnapshot.response.metadata,
            source: "cache",
            stale: false,
            staleReason: null,
            nextRefreshAt,
          },
        };
      }
    }

    if (
      !forceRefresh &&
      this.lastFailureAtMs !== null &&
      currentNow - this.lastFailureAtMs < this.retryCooldownMs
    ) {
      return this.buildStaleFallbackResponse(
        "OpenRouter pricing refresh is in retry cooldown; using last verified pricing data."
      );
    }

    if (this.inFlightRefresh) {
      return this.inFlightRefresh;
    }

    this.inFlightRefresh = this.refreshFromOpenRouter();
    try {
      return await this.inFlightRefresh;
    } finally {
      this.inFlightRefresh = null;
    }
  }

  startPeriodicRefresh(intervalMs = this.cacheTtlMs): void {
    this.stopPeriodicRefresh();
    const effectiveInterval = Math.max(1_000, intervalMs);
    this.refreshIntervalTimer = setInterval(() => {
      void this.getPricing({ forceRefresh: true });
    }, effectiveInterval);
    this.refreshIntervalTimer.unref();
  }

  stopPeriodicRefresh(): void {
    if (this.refreshIntervalTimer !== null) {
      clearInterval(this.refreshIntervalTimer);
      this.refreshIntervalTimer = null;
    }
  }

  private async refreshFromOpenRouter(): Promise<PricingApiResponse> {
    try {
      const headers: Record<string, string> = {
        Accept: "application/json",
      };
      if (this.apiKey) {
        headers.Authorization = `Bearer ${this.apiKey}`;
      }

      const response = await this.fetchImpl(this.openRouterUrl, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!response.ok) {
        throw new Error(
          `OpenRouter API returned HTTP ${response.status}.`
        );
      }

      const payload: unknown = await response.json();
      const parsedMap = parseOpenRouterResponse(payload);

      const syncTimeMs = this.now();
      const lastUpdated = new Date(syncTimeMs).toISOString();
      const nextRefreshAt = new Date(
        syncTimeMs + this.cacheTtlMs
      ).toISOString();

      const catalog = buildPricingCatalogResponse({
        openRouterModels: parsedMap,
        source: "openrouter",
        stale: false,
        staleReason: null,
        lastUpdated,
        cacheTtlMs: this.cacheTtlMs,
        nextRefreshAt,
      });

      if (catalog.metadata.openRouterMatchedCount === 0) {
        throw new Error(
          "OpenRouter API payload did not match any configured catalog models."
        );
      }

      this.lastFailureAtMs = null;
      this.cachedSnapshot = {
        response: catalog,
        fetchedAtMs: syncTimeMs,
        isLiveVerified: true,
      };

      return catalog;
    } catch (error) {
      this.lastFailureAtMs = this.now();
      const reason = toSafeStaleReason(error);
      console.warn(
        `[PricingService] Live OpenRouter refresh failed: ${error instanceof Error ? error.message : "Unknown error"}`
      );
      return this.buildStaleFallbackResponse(reason);
    }
  }

  private buildStaleFallbackResponse(staleReason: string): PricingApiResponse {
    if (this.cachedSnapshot && this.cachedSnapshot.isLiveVerified) {
      const nextRefreshAt =
        this.lastFailureAtMs !== null
          ? new Date(this.lastFailureAtMs + this.retryCooldownMs).toISOString()
          : null;
      return {
        ...this.cachedSnapshot.response,
        stale: true,
        metadata: {
          ...this.cachedSnapshot.response.metadata,
          source: "cache",
          stale: true,
          staleReason,
          nextRefreshAt,
        },
      };
    }

    const fallback = buildPricingCatalogResponse({
      openRouterModels: null,
      source: "verified-fallback",
      stale: true,
      staleReason,
      lastUpdated: `${PRICING_VERIFICATION_DATE}T00:00:00.000Z`,
      cacheTtlMs: this.cacheTtlMs,
      nextRefreshAt:
        this.lastFailureAtMs !== null
          ? new Date(this.lastFailureAtMs + this.retryCooldownMs).toISOString()
          : null,
    });

    this.cachedSnapshot = {
      response: fallback,
      fetchedAtMs: this.now(),
      isLiveVerified: false,
    };

    return fallback;
  }
}

export const pricingService = new PricingService();

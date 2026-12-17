import type { ModelPricingRecord } from "../types/cost.ts";
import type {
  ModelOption,
  ModelTier,
  ProviderConfig,
  ProviderId,
  QualityRequirementOption,
  TaskTypeOption,
  WorkloadInput,
} from "../types/workload.ts";
import { MODEL_PRICING_CATALOG } from "./pricing.ts";

export const TIER_LABELS: Readonly<Record<ModelTier, string>> = {
  flagship: "Flagship",
  "mid-tier": "Mid-tier",
  smallest: "Smallest / Budget",
};

const PROVIDER_DESCRIPTIONS: Readonly<Record<ProviderId, string>> = {
  openai: "GPT-6 flagship, balanced, and high-volume API models",
  anthropic: "Claude Opus, Sonnet, and Haiku model tiers",
  "google-gemini": "Gemini Pro, Flash, and Flash-Lite developer models",
  mistral: "Mistral Large, Small, and edge-friendly Ministral models",
  deepseek: "DeepSeek V4 Pro, Flash, and distilled reasoning models",
  "open-weight": "Meta Llama models hosted on fast inference clouds",
};

/**
 * Builds provider/model dropdown structures dynamically from pricing records,
 * avoiding duplicate static model definitions in the frontend.
 */
export function buildProvidersFromPricing(
  records: readonly ModelPricingRecord[]
): readonly ProviderConfig[] {
  const byProvider = new Map<
    ProviderId,
    { id: ProviderId; name: string; models: ModelOption[] }
  >();

  for (const record of records) {
    let group = byProvider.get(record.providerId);
    if (!group) {
      group = {
        id: record.providerId,
        name: record.providerName,
        models: [],
      };
      byProvider.set(record.providerId, group);
    }

    group.models.push({
      id: record.modelId,
      name: record.modelName,
      tier: record.tier,
      tierLabel: TIER_LABELS[record.tier],
      summary: record.tierEvidence,
    });
  }

  return Array.from(byProvider.values()).map((group) => ({
    id: group.id,
    name: group.name,
    description: PROVIDER_DESCRIPTIONS[group.id] ?? group.name,
    models: group.models,
  }));
}

/**
 * Verified fallback provider list derived from the verified pricing catalog,
 * used only when the backend pricing API is unreachable and no cached response exists.
 */
export const FALLBACK_PROVIDERS: readonly ProviderConfig[] =
  buildProvidersFromPricing(MODEL_PRICING_CATALOG);

export const TASK_TYPES: readonly TaskTypeOption[] = [
  {
    value: "chat",
    label: "Chat",
    description: "Customer support bots or interactive assistants",
  },
  {
    value: "classification",
    label: "Classification / Extraction",
    description: "Tagging tickets, sentiment, or pulling structured fields",
  },
  {
    value: "summarisation",
    label: "Summarisation",
    description: "Condensing documents, emails, or meeting notes",
  },
  {
    value: "code-generation",
    label: "Code Generation",
    description: "Writing, reviewing, or explaining software code",
  },
  {
    value: "rag-qa",
    label: "RAG / Q&A",
    description: "Answering questions grounded in retrieved documents",
  },
  {
    value: "agentic",
    label: "Agentic / Multi-step",
    description: "Tool-calling workflows requiring planning across steps",
  },
];

export const QUALITY_REQUIREMENTS: readonly QualityRequirementOption[] = [
  {
    value: "must-stay-frontier",
    label: "Must Stay Frontier",
    helperText:
      "Only consider top flagship models when maximum accuracy is critical.",
  },
  {
    value: "good-enough",
    label: "Good Enough Is Fine",
    helperText:
      "Open to mid-tier models if quality stays strong for this task type.",
  },
  {
    value: "cheapest-that-works",
    label: "Cheapest That Works",
    helperText:
      "Prefer the lowest-cost model that reliably handles this workload.",
  },
];

export function getProviderById(
  providerId: ProviderId | "",
  providers: readonly ProviderConfig[] = FALLBACK_PROVIDERS
): ProviderConfig | undefined {
  if (!providerId) return undefined;
  return providers.find((provider) => provider.id === providerId);
}

export function getModelsForProvider(
  providerId: ProviderId | "",
  providers: readonly ProviderConfig[] = FALLBACK_PROVIDERS
): readonly ModelOption[] {
  return getProviderById(providerId, providers)?.models ?? [];
}

export function getModelById(
  providerId: ProviderId | "",
  modelId: string,
  providers: readonly ProviderConfig[] = FALLBACK_PROVIDERS
): ModelOption | undefined {
  if (!providerId || !modelId) return undefined;
  return getModelsForProvider(providerId, providers).find(
    (model) => model.id === modelId
  );
}

export function createWorkloadId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `workload-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyWorkload(): WorkloadInput {
  return {
    id: createWorkloadId(),
    name: "",
    provider: "",
    modelId: "",
    monthlyRequests: "",
    avgInputTokens: "",
    avgOutputTokens: "",
    taskType: "",
    qualityRequirement: "",
    repeatedPrefixPercent: "0",
    batchWaitPercent: "0",
  };
}

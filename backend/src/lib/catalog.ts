import {
  HYBRID_MODEL_CONFIGS,
  HYBRID_PROVIDER_CONFIGS,
} from "../config/pricingConfig.ts";
import type {
  ProviderId,
  QualityRequirement,
  TaskType,
} from "../types/intake.ts";
import type { ModelTier } from "../types/pricing.ts";

export interface CatalogModel {
  id: string;
  name: string;
  tier: ModelTier;
}

const providerModelsMap: Record<ProviderId, CatalogModel[]> = {
  openai: [],
  anthropic: [],
  "google-gemini": [],
  mistral: [],
  deepseek: [],
  "open-weight": [],
};

for (const model of HYBRID_MODEL_CONFIGS) {
  providerModelsMap[model.providerId].push({
    id: model.modelId,
    name: model.modelName,
    tier: model.tier,
  });
}

export const PROVIDER_MODELS: Readonly<
  Record<ProviderId, readonly CatalogModel[]>
> = providerModelsMap;

export const VALID_PROVIDER_IDS: readonly ProviderId[] =
  HYBRID_PROVIDER_CONFIGS.map((provider) => provider.id);

export const VALID_TASK_TYPES: readonly TaskType[] = [
  "chat",
  "classification",
  "summarisation",
  "code-generation",
  "rag-qa",
  "agentic",
];

export const VALID_QUALITY_REQUIREMENTS: readonly QualityRequirement[] = [
  "must-stay-frontier",
  "good-enough",
  "cheapest-that-works",
];

export function isValidProvider(value: unknown): value is ProviderId {
  return (
    typeof value === "string" &&
    (VALID_PROVIDER_IDS as readonly string[]).includes(value)
  );
}

export function isValidModelForProvider(
  provider: ProviderId,
  modelId: string
): boolean {
  return PROVIDER_MODELS[provider].some((model) => model.id === modelId);
}

export function isValidTaskType(value: unknown): value is TaskType {
  return (
    typeof value === "string" &&
    (VALID_TASK_TYPES as readonly string[]).includes(value)
  );
}

export function isValidQualityRequirement(
  value: unknown
): value is QualityRequirement {
  return (
    typeof value === "string" &&
    (VALID_QUALITY_REQUIREMENTS as readonly string[]).includes(value)
  );
}

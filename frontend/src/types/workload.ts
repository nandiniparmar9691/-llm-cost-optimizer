export type ProviderId =
  | "openai"
  | "anthropic"
  | "google-gemini"
  | "mistral"
  | "deepseek"
  | "open-weight";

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

export interface ModelOption {
  id: string;
  name: string;
  tier: ModelTier;
  tierLabel: string;
  summary: string;
}

export interface ProviderConfig {
  id: ProviderId;
  name: string;
  description: string;
  models: readonly ModelOption[];
}

export interface TaskTypeOption {
  value: TaskType;
  label: string;
  description: string;
}

export interface QualityRequirementOption {
  value: QualityRequirement;
  label: string;
  helperText: string;
}

export interface WorkloadInput {
  id: string;
  name: string;
  provider: ProviderId | "";
  modelId: string;
  monthlyRequests: string;
  avgInputTokens: string;
  avgOutputTokens: string;
  taskType: TaskType | "";
  qualityRequirement: QualityRequirement | "";
  repeatedPrefixPercent: string;
  batchWaitPercent: string;
}

export type WorkloadErrorField = keyof Omit<WorkloadInput, "id" | "name">;

export type WorkloadErrors = Partial<Record<WorkloadErrorField, string>>;

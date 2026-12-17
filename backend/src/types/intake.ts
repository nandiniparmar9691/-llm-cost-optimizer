export type ProviderId =
  | "openai"
  | "anthropic"
  | "google-gemini"
  | "mistral"
  | "deepseek"
  | "open-weight";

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

export type ExtractableField =
  | "name"
  | "provider"
  | "modelId"
  | "monthlyRequests"
  | "avgInputTokens"
  | "avgOutputTokens"
  | "taskType"
  | "qualityRequirement"
  | "repeatedPrefixPercent"
  | "batchWaitPercent";

export interface ExtractedWorkload {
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
  inferredFields: ExtractableField[];
  missingFields: ExtractableField[];
  inferenceNotes: Partial<Record<ExtractableField, string>>;
  warnings: string[];
}

export interface IntakeParseResponse {
  workloads: ExtractedWorkload[];
  modelUsed: string;
}

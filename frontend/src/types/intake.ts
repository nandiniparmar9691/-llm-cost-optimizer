import type {
  ProviderId,
  QualityRequirement,
  TaskType,
} from "@/types/workload";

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

export interface IntakeErrorResponse {
  code?: string;
  error: string;
  fallbackToManual?: boolean;
}

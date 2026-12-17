import {
  QUALITY_REQUIREMENTS,
  TASK_TYPES,
  createEmptyWorkload,
  createWorkloadId,
  getModelById,
} from "@/data/models";
import { getLastKnownProvidersForStorage } from "@/lib/pricingApi";
import type {
  ProviderConfig,
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadInput,
} from "@/types/workload";

export const WORKLOAD_STORAGE_KEY = "llm-cost-optimizer:workloads:v1";

function isProviderId(
  value: unknown,
  providers: readonly ProviderConfig[]
): value is ProviderId {
  return (
    typeof value === "string" &&
    providers.some((provider) => provider.id === value)
  );
}

function isTaskType(value: unknown): value is TaskType {
  return (
    typeof value === "string" &&
    TASK_TYPES.some((task) => task.value === value)
  );
}

function isQualityRequirement(value: unknown): value is QualityRequirement {
  return (
    typeof value === "string" &&
    QUALITY_REQUIREMENTS.some((option) => option.value === value)
  );
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function sanitizeStoredWorkload(
  raw: unknown,
  providers: readonly ProviderConfig[]
): WorkloadInput | null {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }

  const record = raw as Record<string, unknown>;
  const provider: ProviderId | "" = isProviderId(record.provider, providers)
    ? record.provider
    : "";
  const rawModelId = asString(record.modelId);
  const modelId =
    provider && getModelById(provider, rawModelId, providers) ? rawModelId : "";

  return {
    id: asString(record.id) || createWorkloadId(),
    name: asString(record.name),
    provider,
    modelId,
    monthlyRequests: asString(record.monthlyRequests),
    avgInputTokens: asString(record.avgInputTokens),
    avgOutputTokens: asString(record.avgOutputTokens),
    taskType: isTaskType(record.taskType) ? record.taskType : "",
    qualityRequirement: isQualityRequirement(record.qualityRequirement)
      ? record.qualityRequirement
      : "",
    repeatedPrefixPercent: asString(record.repeatedPrefixPercent, "0"),
    batchWaitPercent: asString(record.batchWaitPercent, "0"),
  };
}

export function loadWorkloadsFromStorage(): WorkloadInput[] {
  if (typeof window === "undefined") {
    return [createEmptyWorkload()];
  }

  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (!raw) {
      return [createEmptyWorkload()];
    }

    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createEmptyWorkload()];
    }

    const knownProviders = getLastKnownProvidersForStorage();
    const sanitized = parsed
      .map((item) => sanitizeStoredWorkload(item, knownProviders))
      .filter((item): item is WorkloadInput => item !== null);

    return sanitized.length > 0 ? sanitized : [createEmptyWorkload()];
  } catch {
    return [createEmptyWorkload()];
  }
}

export function saveWorkloadsToStorage(workloads: readonly WorkloadInput[]): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(WORKLOAD_STORAGE_KEY, JSON.stringify(workloads));
  } catch {
    // Ignore storage quota or private-browsing write errors safely
  }
}

export function clearWorkloadsFromStorage(): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors safely
  }
}

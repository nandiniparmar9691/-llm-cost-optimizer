import { FALLBACK_PROVIDERS, getModelById } from "@/data/models";
import type {
  ProviderConfig,
  WorkloadErrors,
  WorkloadInput,
} from "@/types/workload";

function parseNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : null;
}

export function validateWorkload(
  workload: WorkloadInput,
  providers: readonly ProviderConfig[] = FALLBACK_PROVIDERS
): WorkloadErrors {
  const errors: WorkloadErrors = {};

  if (!workload.provider) {
    errors.provider = "Please select a provider.";
  } else if (!providers.some((provider) => provider.id === workload.provider)) {
    errors.provider = "Please select a supported provider.";
  }

  if (!workload.modelId) {
    errors.modelId = "Please select a model.";
  } else if (
    workload.provider &&
    !getModelById(workload.provider, workload.modelId, providers)
  ) {
    errors.modelId = "Please choose a valid model for the selected provider.";
  }

  const monthlyRequests = parseNumber(workload.monthlyRequests);
  if (monthlyRequests === null || monthlyRequests <= 0) {
    errors.monthlyRequests = "Monthly requests must be greater than 0.";
  }

  const avgInputTokens = parseNumber(workload.avgInputTokens);
  if (avgInputTokens === null || avgInputTokens < 0) {
    errors.avgInputTokens = "Average input tokens cannot be negative.";
  }

  const avgOutputTokens = parseNumber(workload.avgOutputTokens);
  if (avgOutputTokens === null || avgOutputTokens < 0) {
    errors.avgOutputTokens = "Average output tokens cannot be negative.";
  }

  if (!workload.taskType) {
    errors.taskType = "Please select a task type.";
  }

  if (!workload.qualityRequirement) {
    errors.qualityRequirement = "Please select a quality requirement.";
  }

  const repeatedPrefixPercent = parseNumber(workload.repeatedPrefixPercent);
  if (
    repeatedPrefixPercent === null ||
    repeatedPrefixPercent < 0 ||
    repeatedPrefixPercent > 100
  ) {
    errors.repeatedPrefixPercent =
      "Repeated prefix share must be between 0 and 100.";
  }

  const batchWaitPercent = parseNumber(workload.batchWaitPercent);
  if (
    batchWaitPercent === null ||
    batchWaitPercent < 0 ||
    batchWaitPercent > 100
  ) {
    errors.batchWaitPercent =
      "24-hour batch percentage must be between 0 and 100.";
  }

  return errors;
}

export function hasWorkloadErrors(errors: WorkloadErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function validateAllWorkloads(
  workloads: readonly WorkloadInput[],
  providers: readonly ProviderConfig[] = FALLBACK_PROVIDERS
): Record<string, WorkloadErrors> {
  const result: Record<string, WorkloadErrors> = {};
  for (const workload of workloads) {
    const errors = validateWorkload(workload, providers);
    if (hasWorkloadErrors(errors)) {
      result[workload.id] = errors;
    }
  }
  return result;
}

import {
  isValidModelForProvider,
  isValidProvider,
  isValidQualityRequirement,
  isValidTaskType,
} from "./catalog.ts";
import type {
  ExtractableField,
  ExtractedWorkload,
} from "../types/intake.ts";

const ALL_EXTRACTABLE_FIELDS: readonly ExtractableField[] = [
  "name",
  "provider",
  "modelId",
  "monthlyRequests",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixPercent",
  "batchWaitPercent",
];

const REQUIRED_FIELDS: readonly ExtractableField[] = [
  "provider",
  "modelId",
  "monthlyRequests",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
];

function isExtractableField(value: unknown): value is ExtractableField {
  return (
    typeof value === "string" &&
    (ALL_EXTRACTABLE_FIELDS as readonly string[]).includes(value)
  );
}

function stripMarkdownFences(rawText: string): string {
  const trimmed = rawText.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced && fenced[1] ? fenced[1].trim() : trimmed;
}

function parseOptionalNonNegativeNumber(
  value: unknown,
  fieldLabel: string,
  mustBePositive: boolean,
  warnings: string[]
): string {
  if (value === null || value === undefined || value === "") {
    return "";
  }
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value.trim())
        : Number.NaN;

  if (!Number.isFinite(parsed)) {
    warnings.push(`Ignored invalid numeric value for ${fieldLabel}.`);
    return "";
  }
  if (mustBePositive && parsed <= 0) {
    warnings.push(`${fieldLabel} must be greater than 0.`);
    return "";
  }
  if (!mustBePositive && parsed < 0) {
    warnings.push(`${fieldLabel} cannot be negative.`);
    return "";
  }
  return String(Math.round(parsed));
}

function parseOptionalPercentage(
  value: unknown,
  fieldLabel: string,
  warnings: string[]
): string {
  if (value === null || value === undefined || value === "") {
    return "";
  }
  const parsed =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value.trim())
        : Number.NaN;

  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    warnings.push(
      `Ignored out-of-range percentage for ${fieldLabel} (must be 0-100).`
    );
    return "";
  }
  return String(Math.round(parsed));
}

function validateSingleWorkload(raw: unknown): ExtractedWorkload {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("Each extracted workload item must be a JSON object.");
  }

  const record = raw as Record<string, unknown>;
  const warnings: string[] = [];

  const name =
    typeof record.name === "string" ? record.name.trim().slice(0, 100) : "";

  let provider: ExtractedWorkload["provider"] = "";
  if (record.provider !== null && record.provider !== undefined && record.provider !== "") {
    if (isValidProvider(record.provider)) {
      provider = record.provider;
    } else {
      warnings.push(`Unsupported provider "${String(record.provider)}" was cleared.`);
    }
  }

  let modelId = "";
  if (record.modelId !== null && record.modelId !== undefined && record.modelId !== "") {
    const candidateModel = String(record.modelId).trim();
    if (provider && isValidModelForProvider(provider, candidateModel)) {
      modelId = candidateModel;
    } else {
      warnings.push(
        `Model "${candidateModel}" did not match provider "${provider || "none"}" and was cleared.`
      );
    }
  }

  const monthlyRequests = parseOptionalNonNegativeNumber(
    record.monthlyRequests,
    "monthlyRequests",
    true,
    warnings
  );
  const avgInputTokens = parseOptionalNonNegativeNumber(
    record.avgInputTokens,
    "avgInputTokens",
    false,
    warnings
  );
  const avgOutputTokens = parseOptionalNonNegativeNumber(
    record.avgOutputTokens,
    "avgOutputTokens",
    false,
    warnings
  );

  let taskType: ExtractedWorkload["taskType"] = "";
  if (record.taskType !== null && record.taskType !== undefined && record.taskType !== "") {
    if (isValidTaskType(record.taskType)) {
      taskType = record.taskType;
    } else {
      warnings.push(`Unsupported taskType "${String(record.taskType)}" was cleared.`);
    }
  }

  let qualityRequirement: ExtractedWorkload["qualityRequirement"] = "";
  if (
    record.qualityRequirement !== null &&
    record.qualityRequirement !== undefined &&
    record.qualityRequirement !== ""
  ) {
    if (isValidQualityRequirement(record.qualityRequirement)) {
      qualityRequirement = record.qualityRequirement;
    } else {
      warnings.push(
        `Unsupported qualityRequirement "${String(record.qualityRequirement)}" was cleared.`
      );
    }
  }

  const repeatedPrefixPercent = parseOptionalPercentage(
    record.repeatedPrefixPercent,
    "repeatedPrefixPercent",
    warnings
  );
  const batchWaitPercent = parseOptionalPercentage(
    record.batchWaitPercent,
    "batchWaitPercent",
    warnings
  );

  const populatedValues: Record<ExtractableField, string> = {
    name,
    provider,
    modelId,
    monthlyRequests,
    avgInputTokens,
    avgOutputTokens,
    taskType,
    qualityRequirement,
    repeatedPrefixPercent,
    batchWaitPercent,
  };

  const inferredFields: ExtractableField[] = [];
  if (Array.isArray(record.inferredFields)) {
    for (const item of record.inferredFields) {
      if (
        isExtractableField(item) &&
        populatedValues[item] !== "" &&
        !inferredFields.includes(item)
      ) {
        inferredFields.push(item);
      }
    }
  }

  const inferenceNotes: Partial<Record<ExtractableField, string>> = {};
  if (
    typeof record.inferenceNotes === "object" &&
    record.inferenceNotes !== null &&
    !Array.isArray(record.inferenceNotes)
  ) {
    for (const [key, note] of Object.entries(record.inferenceNotes)) {
      if (
        isExtractableField(key) &&
        typeof note === "string" &&
        note.trim() !== "" &&
        populatedValues[key] !== ""
      ) {
        inferenceNotes[key] = note.trim().slice(0, 200);
      }
    }
  }

  const missingFields: ExtractableField[] = REQUIRED_FIELDS.filter(
    (field) => populatedValues[field] === ""
  );

  return {
    name,
    provider,
    modelId,
    monthlyRequests,
    avgInputTokens,
    avgOutputTokens,
    taskType,
    qualityRequirement,
    repeatedPrefixPercent,
    batchWaitPercent,
    inferredFields,
    missingFields,
    inferenceNotes,
    warnings,
  };
}

export function parseAndValidateIntakeJson(
  rawText: string
): ExtractedWorkload[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripMarkdownFences(rawText));
  } catch {
    throw new Error("LLM response was not valid JSON.");
  }

  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("LLM response JSON must be an object with a workloads array.");
  }

  const workloadsRaw = (parsed as Record<string, unknown>).workloads;
  if (!Array.isArray(workloadsRaw) || workloadsRaw.length === 0) {
    throw new Error(
      "LLM response must include a non-empty workloads array."
    );
  }

  if (workloadsRaw.length > 10) {
    throw new Error("LLM response exceeded the maximum of 10 workloads.");
  }

  return workloadsRaw.map((item) => validateSingleWorkload(item));
}

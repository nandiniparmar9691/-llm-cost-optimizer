import { randomBytes } from "node:crypto";
import { getSupabaseClient } from "../config/supabase.ts";
import type {
  CreatePublicReportInput,
  ModelComparisonOption,
  OptimizationStatus,
  OptimizationStepDetail,
  PublicReportData,
  PublicWorkloadSummary,
  QualityRequirement,
  SavingsByLever,
  TaskType,
} from "../types/report.ts";

const VALID_SLUG_REGEX = /^[A-Za-z0-9_-]{6,32}$/;
const VALID_STATUSES: readonly OptimizationStatus[] = [
  "applied",
  "unavailable",
  "not-applicable",
];
const VALID_TIERS = ["flagship", "mid-tier", "smallest"] as const;
const VALID_TASKS: readonly TaskType[] = [
  "chat",
  "classification",
  "summarisation",
  "code-generation",
  "rag-qa",
  "agentic",
];
const VALID_QUALITIES: readonly QualityRequirement[] = [
  "must-stay-frontier",
  "good-enough",
  "cheapest-that-works",
];
const MAX_WORKLOADS = 25;
const MAX_CURRENCY = 1_000_000_000;

export class ReportValidationError extends Error {
  readonly statusCode = 400;
  readonly code = "INVALID_REPORT_INPUT";

  constructor(message: string) {
    super(message);
  }
}

export class ReportStorageError extends Error {
  readonly statusCode = 503;
  readonly code = "REPORT_STORAGE_FAILED";
  readonly devDetails?: string | undefined;

  constructor(
    message = "Unable to save or retrieve the shareable report right now.",
    devDetails?: string
  ) {
    super(message);
    if (devDetails !== undefined) {
      this.devDetails = devDetails;
    }
  }
}

export interface ReportRepository {
  insertReport(
    slug: string,
    payload: CreatePublicReportInput
  ): Promise<PublicReportData>;
  findReportBySlug(slug: string): Promise<PublicReportData | null>;
}

function roundTwo(value: number): number {
  return Math.round(value * 100) / 100;
}

function sanitizeSafeLabel(
  raw: unknown,
  fallback: string,
  maxLength = 100
): string {
  if (typeof raw !== "string") return fallback;
  // Strip control characters and redact any accidental email addresses for privacy safety
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]{2,}/g, "[redacted]")
    .trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLength);
}

function parseFiniteNonNegative(
  value: unknown,
  fieldName: string,
  max = MAX_CURRENCY
): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > max) {
    throw new ReportValidationError(`${fieldName} must be a valid non-negative number.`);
  }
  return value;
}

function parseStepDetail(raw: unknown, label: string): OptimizationStepDetail {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new ReportValidationError(`${label} breakdown is invalid.`);
  }
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.status !== "string" ||
    !(VALID_STATUSES as readonly string[]).includes(obj.status)
  ) {
    throw new ReportValidationError(`${label} status is invalid.`);
  }
  return {
    status: obj.status as OptimizationStatus,
    savings: parseFiniteNonNegative(obj.savings, `${label} savings`),
    explanation: sanitizeSafeLabel(obj.explanation, "", 500),
  };
}

function parseModelOptions(raw: unknown): readonly ModelComparisonOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 3).map((item, idx) => {
    if (typeof item !== "object" || item === null || Array.isArray(item)) {
      throw new ReportValidationError(`Top model option ${idx + 1} is invalid.`);
    }
    const obj = item as Record<string, unknown>;
    const tier =
      typeof obj.tier === "string" &&
      (VALID_TIERS as readonly string[]).includes(obj.tier)
        ? (obj.tier as (typeof VALID_TIERS)[number])
        : "mid-tier";

    return {
      providerId: sanitizeSafeLabel(obj.providerId, "unknown", 60),
      providerName: sanitizeSafeLabel(obj.providerName, "Provider", 80),
      modelId: sanitizeSafeLabel(obj.modelId, "model", 100),
      modelName: sanitizeSafeLabel(obj.modelName, "Model", 100),
      tier,
      monthlyListCost: parseFiniteNonNegative(
        obj.monthlyListCost,
        "Model option cost"
      ),
      advantages: sanitizeSafeLabel(obj.advantages, "", 400),
      tradeOff: sanitizeSafeLabel(obj.tradeOff, "", 400),
    };
  });
}

function sanitizeWorkloadSummary(
  raw: unknown,
  index: number
): PublicWorkloadSummary {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new ReportValidationError(`Workload ${index + 1} must be an object.`);
  }
  const obj = raw as Record<string, unknown>;

  if (
    typeof obj.taskType !== "string" ||
    !(VALID_TASKS as readonly string[]).includes(obj.taskType)
  ) {
    throw new ReportValidationError(`Workload ${index + 1} has an invalid taskType.`);
  }
  if (
    typeof obj.qualityRequirement !== "string" ||
    !(VALID_QUALITIES as readonly string[]).includes(obj.qualityRequirement)
  ) {
    throw new ReportValidationError(
      `Workload ${index + 1} has an invalid qualityRequirement.`
    );
  }
  if (
    typeof obj.currentTier !== "string" ||
    !(VALID_TIERS as readonly string[]).includes(obj.currentTier) ||
    typeof obj.recommendedTier !== "string" ||
    !(VALID_TIERS as readonly string[]).includes(obj.recommendedTier)
  ) {
    throw new ReportValidationError(`Workload ${index + 1} has an invalid tier.`);
  }

  const routingRaw =
    typeof obj.routing === "object" && obj.routing !== null
      ? (obj.routing as Record<string, unknown>)
      : null;
  if (
    !routingRaw ||
    typeof routingRaw.status !== "string" ||
    !(VALID_STATUSES as readonly string[]).includes(routingRaw.status)
  ) {
    throw new ReportValidationError(`Workload ${index + 1} routing detail is invalid.`);
  }

  const meterlineRaw =
    typeof obj.meterline === "object" && obj.meterline !== null
      ? (obj.meterline as Record<string, unknown>)
      : null;
  if (
    !meterlineRaw ||
    typeof meterlineRaw.status !== "string" ||
    !(VALID_STATUSES as readonly string[]).includes(meterlineRaw.status)
  ) {
    throw new ReportValidationError(
      `Workload ${index + 1} Meterline detail is invalid.`
    );
  }

  return {
    workloadId: sanitizeSafeLabel(obj.workloadId, `w-${index + 1}`, 80),
    workloadName: sanitizeSafeLabel(
      obj.workloadName,
      `Workload ${index + 1}`,
      100
    ),
    taskType: obj.taskType as TaskType,
    qualityRequirement: obj.qualityRequirement as QualityRequirement,
    monthlyRequests: parseFiniteNonNegative(
      obj.monthlyRequests,
      "monthlyRequests",
      1_000_000_000_000
    ),
    monthlyInputTokens: parseFiniteNonNegative(
      obj.monthlyInputTokens,
      "monthlyInputTokens",
      1_000_000_000_000_000
    ),
    monthlyOutputTokens: parseFiniteNonNegative(
      obj.monthlyOutputTokens,
      "monthlyOutputTokens",
      1_000_000_000_000_000
    ),
    currentProviderId: sanitizeSafeLabel(obj.currentProviderId, "provider", 60),
    currentProviderName: sanitizeSafeLabel(obj.currentProviderName, "Provider", 80),
    currentModelId: sanitizeSafeLabel(obj.currentModelId, "model", 100),
    currentModelName: sanitizeSafeLabel(obj.currentModelName, "Model", 100),
    currentTier: obj.currentTier as (typeof VALID_TIERS)[number],
    currentInputCost: parseFiniteNonNegative(
      obj.currentInputCost,
      "currentInputCost"
    ),
    currentOutputCost: parseFiniteNonNegative(
      obj.currentOutputCost,
      "currentOutputCost"
    ),
    currentMonthlyCost: parseFiniteNonNegative(
      obj.currentMonthlyCost,
      "currentMonthlyCost"
    ),
    recommendedProviderId: sanitizeSafeLabel(
      obj.recommendedProviderId,
      "provider",
      60
    ),
    recommendedProviderName: sanitizeSafeLabel(
      obj.recommendedProviderName,
      "Provider",
      80
    ),
    recommendedModelId: sanitizeSafeLabel(
      obj.recommendedModelId,
      "model",
      100
    ),
    recommendedModelName: sanitizeSafeLabel(
      obj.recommendedModelName,
      "Model",
      100
    ),
    recommendedTier: obj.recommendedTier as (typeof VALID_TIERS)[number],
    costAfterDowngrade: parseFiniteNonNegative(
      obj.costAfterDowngrade,
      "costAfterDowngrade"
    ),
    costAfterCaching: parseFiniteNonNegative(
      obj.costAfterCaching,
      "costAfterCaching"
    ),
    costAfterBatch: parseFiniteNonNegative(obj.costAfterBatch, "costAfterBatch"),
    costAfterRouting: parseFiniteNonNegative(
      obj.costAfterRouting,
      "costAfterRouting"
    ),
    optimizedMonthlyCost: parseFiniteNonNegative(
      obj.optimizedMonthlyCost,
      "optimizedMonthlyCost"
    ),
    monthlySavings: parseFiniteNonNegative(obj.monthlySavings, "monthlySavings"),
    annualSavings: parseFiniteNonNegative(obj.annualSavings, "annualSavings"),
    savingsPercentage: parseFiniteNonNegative(
      obj.savingsPercentage,
      "savingsPercentage",
      100
    ),
    downgrade: parseStepDetail(obj.downgrade, "Downgrade"),
    caching: parseStepDetail(obj.caching, "Caching"),
    batch: parseStepDetail(obj.batch, "Batch"),
    routing: {
      status: routingRaw.status as OptimizationStatus,
      savings: parseFiniteNonNegative(routingRaw.savings, "Routing savings"),
      primaryModelId: sanitizeSafeLabel(routingRaw.primaryModelId, "", 100),
      primaryModelName: sanitizeSafeLabel(routingRaw.primaryModelName, "", 100),
      primaryTrafficPercent: parseFiniteNonNegative(
        routingRaw.primaryTrafficPercent,
        "primaryTrafficPercent",
        100
      ),
      routedModelId:
        typeof routingRaw.routedModelId === "string"
          ? sanitizeSafeLabel(routingRaw.routedModelId, "", 100) || null
          : null,
      routedModelName:
        typeof routingRaw.routedModelName === "string"
          ? sanitizeSafeLabel(routingRaw.routedModelName, "", 100) || null
          : null,
      routedTrafficPercent: parseFiniteNonNegative(
        routingRaw.routedTrafficPercent,
        "routedTrafficPercent",
        100
      ),
      explanation: sanitizeSafeLabel(routingRaw.explanation, "", 500),
    },
    meterline: {
      status: meterlineRaw.status as OptimizationStatus,
      discountRate: parseFiniteNonNegative(
        meterlineRaw.discountRate,
        "discountRate",
        1
      ),
      eligibleListPriceCost: parseFiniteNonNegative(
        meterlineRaw.eligibleListPriceCost,
        "eligibleListPriceCost"
      ),
      savings: parseFiniteNonNegative(meterlineRaw.savings, "Meterline savings"),
      explanation: sanitizeSafeLabel(meterlineRaw.explanation, "", 500),
    },
    recommendationSummary: sanitizeSafeLabel(
      obj.recommendationSummary,
      "",
      500
    ),
    topModelOptions: parseModelOptions(obj.topModelOptions),
  };
}

export function validateCreateReportInput(
  rawBody: unknown
): CreatePublicReportInput {
  if (typeof rawBody !== "object" || rawBody === null || Array.isArray(rawBody)) {
    throw new ReportValidationError("Report payload must be a JSON object.");
  }
  const body = rawBody as Record<string, unknown>;

  if (!Array.isArray(body.workloads) || body.workloads.length === 0) {
    throw new ReportValidationError(
      "Report must include at least one analyzed workload."
    );
  }
  if (body.workloads.length > MAX_WORKLOADS) {
    throw new ReportValidationError(
      `Report cannot exceed ${MAX_WORKLOADS} workloads.`
    );
  }

  const leverRaw =
    typeof body.savingsByLever === "object" && body.savingsByLever !== null
      ? (body.savingsByLever as Record<string, unknown>)
      : null;
  if (!leverRaw) {
    throw new ReportValidationError("Report is missing savingsByLever breakdown.");
  }

  const savingsByLever: SavingsByLever = {
    downgrade: parseFiniteNonNegative(leverRaw.downgrade, "downgrade savings"),
    caching: parseFiniteNonNegative(leverRaw.caching, "caching savings"),
    batch: parseFiniteNonNegative(leverRaw.batch, "batch savings"),
    routing: parseFiniteNonNegative(leverRaw.routing, "routing savings"),
    meterline: parseFiniteNonNegative(leverRaw.meterline, "meterline savings"),
  };

  const workloads = body.workloads.map((w, idx) =>
    sanitizeWorkloadSummary(w, idx)
  );

  return {
    totalCurrentMonthlyCost: roundTwo(
      parseFiniteNonNegative(
        body.totalCurrentMonthlyCost,
        "totalCurrentMonthlyCost"
      )
    ),
    totalOptimizedMonthlyCost: roundTwo(
      parseFiniteNonNegative(
        body.totalOptimizedMonthlyCost,
        "totalOptimizedMonthlyCost"
      )
    ),
    totalMonthlySavings: roundTwo(
      parseFiniteNonNegative(body.totalMonthlySavings, "totalMonthlySavings")
    ),
    totalAnnualSavings: roundTwo(
      parseFiniteNonNegative(body.totalAnnualSavings, "totalAnnualSavings")
    ),
    savingsPercentage: roundTwo(
      parseFiniteNonNegative(body.savingsPercentage, "savingsPercentage", 100)
    ),
    savingsByLever,
    workloads,
    pricingLastUpdated:
      typeof body.pricingLastUpdated === "string" &&
      body.pricingLastUpdated.trim() !== ""
        ? body.pricingLastUpdated.trim().slice(0, 64)
        : null,
  };
}

export function isValidReportSlug(slug: unknown): slug is string {
  return typeof slug === "string" && VALID_SLUG_REGEX.test(slug);
}

export function generatePublicReportSlug(): string {
  return randomBytes(8).toString("base64url");
}

function mapDbRowToPublicReport(row: Record<string, unknown>): PublicReportData {
  return {
    slug: String(row.public_slug ?? ""),
    createdAt: String(row.created_at ?? new Date().toISOString()),
    pricingLastUpdated:
      typeof row.pricing_last_updated === "string"
        ? row.pricing_last_updated
        : null,
    totalCurrentMonthlyCost: Number(row.total_current_monthly_cost ?? 0),
    totalOptimizedMonthlyCost: Number(row.total_optimized_monthly_cost ?? 0),
    totalMonthlySavings: Number(row.total_monthly_savings ?? 0),
    totalAnnualSavings: Number(row.total_annual_savings ?? 0),
    savingsPercentage: Number(row.savings_percentage ?? 0),
    savingsByLever: row.savings_by_lever as SavingsByLever,
    workloads: Array.isArray(row.workloads_summary)
      ? (row.workloads_summary as PublicWorkloadSummary[])
      : [],
  };
}

function buildSafeDbDevDetails(
  error: { code?: string; message?: string; hint?: string } | null
): string | undefined {
  if (!error) return undefined;
  const code = error.code ?? "unknown";
  if (code === "PGRST205") {
    return "Supabase PostgREST could not find table 'public.reports' in schema cache (PGRST205). Run backend/supabase/migrations/20261220_fix_reports_and_budget.sql in Supabase SQL Editor and reload schema cache.";
  }
  const safeMessage = sanitizeSafeLabel(error.message, "", 200);
  const safeHint = sanitizeSafeLabel(error.hint, "", 160);
  return [`code=${code}`, safeMessage, safeHint].filter(Boolean).join(" | ");
}

function throwMappedStorageError(
  operation: "insert" | "select",
  error: { code?: string; message?: string; hint?: string } | null
): never {
  const code = error?.code ?? "unknown";
  const devDetails = buildSafeDbDevDetails(error);
  console.error(
    `[ReportRepository] Supabase ${operation} failed (code: ${code})${devDetails ? `: ${devDetails}` : "."}`
  );
  throw new ReportStorageError(
    "Unable to save or retrieve the shareable report right now.",
    devDetails
  );
}

export class SupabaseReportRepository implements ReportRepository {
  async insertReport(
    slug: string,
    payload: CreatePublicReportInput
  ): Promise<PublicReportData> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .schema("public")
      .from("reports")
      .insert({
        public_slug: slug,
        total_current_monthly_cost: payload.totalCurrentMonthlyCost,
        total_optimized_monthly_cost: payload.totalOptimizedMonthlyCost,
        total_monthly_savings: payload.totalMonthlySavings,
        total_annual_savings: payload.totalAnnualSavings,
        savings_percentage: payload.savingsPercentage,
        savings_by_lever: payload.savingsByLever,
        workloads_summary: payload.workloads,
        pricing_last_updated: payload.pricingLastUpdated,
      })
      .select(
        "public_slug, total_current_monthly_cost, total_optimized_monthly_cost, total_monthly_savings, total_annual_savings, savings_percentage, savings_by_lever, workloads_summary, pricing_last_updated, created_at"
      )
      .single();

    if (error || !data) {
      throwMappedStorageError("insert", error);
    }

    return mapDbRowToPublicReport(data as Record<string, unknown>);
  }

  async findReportBySlug(slug: string): Promise<PublicReportData | null> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .schema("public")
      .from("reports")
      .select(
        "public_slug, total_current_monthly_cost, total_optimized_monthly_cost, total_monthly_savings, total_annual_savings, savings_percentage, savings_by_lever, workloads_summary, pricing_last_updated, created_at"
      )
      .eq("public_slug", slug)
      .maybeSingle();

    if (error) {
      throwMappedStorageError("select", error);
    }

    if (!data) {
      return null;
    }

    return mapDbRowToPublicReport(data as Record<string, unknown>);
  }
}

export interface ReportServiceOptions {
  repository?: ReportRepository;
  slugGenerator?: () => string;
}

export class ReportService {
  private readonly repository: ReportRepository;
  private readonly slugGenerator: () => string;

  constructor(options: ReportServiceOptions = {}) {
    this.repository = options.repository ?? new SupabaseReportRepository();
    this.slugGenerator = options.slugGenerator ?? generatePublicReportSlug;
  }

  async createPublicReport(rawBody: unknown): Promise<PublicReportData> {
    const validated = validateCreateReportInput(rawBody);
    const slug = this.slugGenerator();
    if (!isValidReportSlug(slug)) {
      throw new ReportStorageError("Generated report identifier was invalid.");
    }
    return this.repository.insertReport(slug, validated);
  }

  async getPublicReportBySlug(slug: string): Promise<PublicReportData | null> {
    if (!isValidReportSlug(slug)) {
      return null;
    }
    return this.repository.findReportBySlug(slug);
  }
}

export const reportService = new ReportService();

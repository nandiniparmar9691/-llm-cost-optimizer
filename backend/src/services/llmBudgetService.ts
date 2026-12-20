import { getSupabaseClient } from "../config/supabase.ts";

const DEFAULT_DAILY_BUDGET_USD = 5.0;
export const GEMINI_MAX_OUTPUT_TOKENS = 2048;

export class DailyBudgetExceededError extends Error {
  readonly statusCode = 429;
  readonly code = "AI_DAILY_BUDGET_EXCEEDED";

  constructor(
    message = "The daily AI parsing budget ($5/day) has been reached. You can still enter your workloads manually below."
  ) {
    super(message);
  }
}

export class BudgetTrackingUnavailableError extends Error {
  readonly statusCode = 503;
  readonly code = "AI_BUDGET_UNAVAILABLE";

  constructor(
    message = "AI budget tracking is temporarily unavailable. Please continue using the manual workload form below."
  ) {
    super(message);
  }
}

export interface GeminiTokenUsage {
  inputTokens: number;
  outputTokens: number;
}

export interface BudgetReservation {
  usageDate: string;
  model: string;
  reservedCostUsd: number;
  estimatedInputTokens: number;
}

export interface BudgetReserveResult {
  allowed: boolean;
  estimatedCostUsd: number;
  reservedCostUsd: number;
  requestCount: number;
}

export interface LlmBudgetStore {
  reserve(params: {
    usageDate: string;
    estimatedCostUsd: number;
    dailyLimitUsd: number;
  }): Promise<BudgetReserveResult>;
  finalize(params: {
    usageDate: string;
    reservedCostUsd: number;
    actualCostUsd: number;
    inputTokens: number;
    outputTokens: number;
  }): Promise<void>;
}

function parsePositiveNumberEnv(
  rawValue: string | undefined,
  fallback: number
): number {
  if (!rawValue) return fallback;
  const parsed = Number(rawValue.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Conservative token pricing estimates (USD per 1M tokens) used solely for the
 * backend $5/day safety cap. These are intentional upper-bound estimates and
 * are NOT exact Google provider invoice charges.
 */
export function getConservativeGeminiRatesPer1M(model: string): {
  inputPer1M: number;
  outputPer1M: number;
} {
  if (model.toLowerCase().includes("pro")) {
    return { inputPer1M: 2.5, outputPer1M: 15.0 };
  }
  return { inputPer1M: 0.3, outputPer1M: 2.5 };
}

export function estimateGeminiCostUsd(
  inputTokens: number,
  outputTokens: number,
  model: string
): number {
  const { inputPer1M, outputPer1M } = getConservativeGeminiRatesPer1M(model);
  const rawCost =
    (Math.max(0, inputTokens) / 1_000_000) * inputPer1M +
    (Math.max(0, outputTokens) / 1_000_000) * outputPer1M;
  return Math.round(rawCost * 1_000_000) / 1_000_000;
}

export class SupabaseLlmBudgetStore implements LlmBudgetStore {
  async reserve(params: {
    usageDate: string;
    estimatedCostUsd: number;
    dailyLimitUsd: number;
  }): Promise<BudgetReserveResult> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase.rpc("reserve_gemini_budget", {
      p_usage_date: params.usageDate,
      p_estimated_cost: params.estimatedCostUsd,
      p_daily_limit: params.dailyLimitUsd,
    });

    if (error) {
      const hint =
        error.code === "42702"
          ? " Run backend/supabase/migrations/20261220_fix_reports_and_budget.sql in Supabase SQL Editor to qualify reserve_gemini_budget columns."
          : "";
      console.error(
        `[LlmBudgetStore] reserve_gemini_budget failed (code: ${error.code ?? "unknown"}${error.message ? `: ${error.message}` : ""}).${hint}`
      );
      throw new BudgetTrackingUnavailableError();
    }

    const row = Array.isArray(data)
      ? (data[0] as Record<string, unknown> | undefined)
      : (data as Record<string, unknown> | null);

    if (!row || typeof row.allowed !== "boolean") {
      throw new BudgetTrackingUnavailableError();
    }

    return {
      allowed: row.allowed,
      estimatedCostUsd: Number(row.estimated_cost_usd ?? 0),
      reservedCostUsd: Number(row.reserved_cost_usd ?? 0),
      requestCount: Number(row.request_count ?? 0),
    };
  }

  async finalize(params: {
    usageDate: string;
    reservedCostUsd: number;
    actualCostUsd: number;
    inputTokens: number;
    outputTokens: number;
  }): Promise<void> {
    const supabase = getSupabaseClient();
    const { error } = await supabase.rpc("finalize_gemini_usage", {
      p_usage_date: params.usageDate,
      p_reserved_cost: params.reservedCostUsd,
      p_actual_cost: params.actualCostUsd,
      p_input_tokens: params.inputTokens,
      p_output_tokens: params.outputTokens,
    });

    if (error) {
      console.error(
        `[LlmBudgetStore] finalize_gemini_usage failed (code: ${error.code ?? "unknown"}${error.message ? `: ${error.message}` : ""}).`
      );
    }
  }
}

export interface LlmBudgetServiceOptions {
  store?: LlmBudgetStore;
  dailyLimitUsd?: number;
  now?: () => number;
}

export class LlmBudgetService {
  private readonly store: LlmBudgetStore;
  private readonly dailyLimitUsd: number;
  private readonly now: () => number;
  private lockQueue: Promise<void> = Promise.resolve();

  constructor(options: LlmBudgetServiceOptions = {}) {
    this.store = options.store ?? new SupabaseLlmBudgetStore();
    this.dailyLimitUsd =
      options.dailyLimitUsd ??
      parsePositiveNumberEnv(
        process.env.LLM_DAILY_BUDGET_USD,
        DEFAULT_DAILY_BUDGET_USD
      );
    this.now = options.now ?? (() => Date.now());
  }

  getDailyLimitUsd(): number {
    return this.dailyLimitUsd;
  }

  private runSerialized<T>(task: () => Promise<T>): Promise<T> {
    const run = this.lockQueue.then(task, task);
    this.lockQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  async reserveForGemini(
    promptCharCount: number,
    model: string
  ): Promise<BudgetReservation> {
    return this.runSerialized(async () => {
      const usageDate = new Date(this.now()).toISOString().slice(0, 10);
      // Conservative estimate: ~3 chars/token + prompt framing overhead
      const estimatedInputTokens = Math.max(
        100,
        Math.ceil(promptCharCount / 3) + 250
      );
      const reservedCostUsd = Math.max(
        0.005,
        estimateGeminiCostUsd(
          estimatedInputTokens,
          GEMINI_MAX_OUTPUT_TOKENS,
          model
        )
      );

      const result = await this.store.reserve({
        usageDate,
        estimatedCostUsd: reservedCostUsd,
        dailyLimitUsd: this.dailyLimitUsd,
      });

      if (!result.allowed) {
        throw new DailyBudgetExceededError();
      }

      return {
        usageDate,
        model,
        reservedCostUsd,
        estimatedInputTokens,
      };
    });
  }

  async finalizeForGemini(
    reservation: BudgetReservation,
    usage: GeminiTokenUsage | null
  ): Promise<void> {
    return this.runSerialized(async () => {
      const inputTokens =
        usage && Number.isFinite(usage.inputTokens) && usage.inputTokens >= 0
          ? Math.round(usage.inputTokens)
          : reservation.estimatedInputTokens;
      const outputTokens =
        usage && Number.isFinite(usage.outputTokens) && usage.outputTokens >= 0
          ? Math.round(usage.outputTokens)
          : 0;

      // If usage metadata is missing or the call failed, retain the full conservative reservation
      const actualCostUsd = usage
        ? Math.max(
            0.0001,
            estimateGeminiCostUsd(inputTokens, outputTokens, reservation.model)
          )
        : reservation.reservedCostUsd;

      await this.store.finalize({
        usageDate: reservation.usageDate,
        reservedCostUsd: reservation.reservedCostUsd,
        actualCostUsd,
        inputTokens,
        outputTokens,
      });
    });
  }
}

export const llmBudgetService = new LlmBudgetService();

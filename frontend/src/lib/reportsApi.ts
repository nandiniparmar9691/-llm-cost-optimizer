import type { CostAnalysisResult } from "../types/cost.ts";
import type {
  CreatePublicReportResponse,
  GetPublicReportResponse,
} from "../types/report.ts";

const API_BASE_URL =
  (
    import.meta as { env?: { VITE_API_BASE_URL?: string } }
  ).env?.VITE_API_BASE_URL?.replace(/\/$/, "") ?? "";

export class ReportApiError extends Error {
  readonly code: string;
  readonly statusCode: number;

  constructor(message: string, code = "REPORT_ERROR", statusCode = 500) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

const reportPromiseCache = new Map<string, Promise<CreatePublicReportResponse>>();

export function buildReportFingerprint(
  analysis: CostAnalysisResult,
  pricingLastUpdated?: string | null
): string {
  return JSON.stringify({
    totalCurrentMonthlyCost: analysis.totalCurrentMonthlyCost,
    totalOptimizedMonthlyCost: analysis.totalOptimizedMonthlyCost,
    totalMonthlySavings: analysis.totalMonthlySavings,
    pricingLastUpdated: pricingLastUpdated ?? null,
    workloads: analysis.workloads.map((w) => ({
      workloadName: w.workloadName,
      currentModelId: w.currentModelId,
      recommendedModelId: w.recommendedModelId,
      monthlyRequests: w.monthlyRequests,
      monthlyInputTokens: w.monthlyInputTokens,
      monthlyOutputTokens: w.monthlyOutputTokens,
      optimizedMonthlyCost: w.optimizedMonthlyCost,
    })),
  });
}

export function clearReportCacheForTests(): void {
  reportPromiseCache.clear();
}

export async function createPublicReport(
  analysis: CostAnalysisResult,
  pricingLastUpdated?: string | null
): Promise<CreatePublicReportResponse> {
  const endpoint = `${API_BASE_URL}/api/reports`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        totalCurrentMonthlyCost: analysis.totalCurrentMonthlyCost,
        totalOptimizedMonthlyCost: analysis.totalOptimizedMonthlyCost,
        totalMonthlySavings: analysis.totalMonthlySavings,
        totalAnnualSavings: analysis.totalAnnualSavings,
        savingsPercentage: analysis.savingsPercentage,
        savingsByLever: analysis.savingsByLever,
        workloads: analysis.workloads,
        pricingLastUpdated: pricingLastUpdated ?? null,
      }),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new ReportApiError(
        "Saving the shareable report timed out.",
        "REPORT_TIMEOUT",
        504
      );
    }
    throw new ReportApiError(
      "Could not reach the backend to save your shareable report.",
      "NETWORK_ERROR",
      0
    );
  }

  if (!response.ok) {
    let message = `Unable to save shareable report (HTTP ${response.status}).`;
    let code = "REPORT_SAVE_FAILED";
    try {
      const errBody = (await response.json()) as {
        error?: string;
        code?: string;
      };
      if (errBody?.error) message = errBody.error;
      if (errBody?.code) code = errBody.code;
    } catch {
      // Ignore non-JSON error body
    }
    throw new ReportApiError(message, code, response.status);
  }

  const data = (await response.json()) as CreatePublicReportResponse;
  if (!data || data.ok !== true || !data.slug || !data.reportUrl) {
    throw new ReportApiError(
      "Server returned an invalid shareable report payload.",
      "INVALID_RESPONSE",
      502
    );
  }

  return data;
}

export function getOrCreatePublicReport(
  analysis: CostAnalysisResult,
  pricingLastUpdated?: string | null
): Promise<CreatePublicReportResponse> {
  const fingerprint = buildReportFingerprint(analysis, pricingLastUpdated);
  const existing = reportPromiseCache.get(fingerprint);
  if (existing) {
    return existing;
  }

  const promise = createPublicReport(analysis, pricingLastUpdated).catch(
    (err) => {
      // Do not keep failed attempts cached so retry works cleanly
      reportPromiseCache.delete(fingerprint);
      throw err;
    }
  );
  reportPromiseCache.set(fingerprint, promise);
  return promise;
}

export async function fetchPublicReport(
  slug: string
): Promise<GetPublicReportResponse> {
  const endpoint = `${API_BASE_URL}/api/reports/${encodeURIComponent(slug)}`;

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError")
    ) {
      throw new ReportApiError(
        "Loading the shared report timed out.",
        "REPORT_TIMEOUT",
        504
      );
    }
    throw new ReportApiError(
      "Could not connect to the backend to load this report.",
      "NETWORK_ERROR",
      0
    );
  }

  if (!response.ok) {
    let message =
      response.status === 404
        ? "This shared report link does not exist or may have expired."
        : `Unable to load shared report (HTTP ${response.status}).`;
    let code =
      response.status === 404 ? "REPORT_NOT_FOUND" : "REPORT_FETCH_FAILED";
    try {
      const errBody = (await response.json()) as {
        error?: string;
        code?: string;
      };
      if (errBody?.error) message = errBody.error;
      if (errBody?.code) code = errBody.code;
    } catch {
      // Ignore non-JSON body
    }
    throw new ReportApiError(message, code, response.status);
  }

  const data = (await response.json()) as GetPublicReportResponse;
  if (!data || data.ok !== true || !data.report) {
    throw new ReportApiError(
      "Server returned an invalid shared report payload.",
      "INVALID_RESPONSE",
      502
    );
  }

  return data;
}

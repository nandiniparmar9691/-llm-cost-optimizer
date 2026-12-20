import type { SavingsByLever, WorkloadCostBreakdown } from "./cost.ts";

export interface PublicReportData {
  slug: string;
  createdAt: string;
  pricingLastUpdated: string | null;
  totalCurrentMonthlyCost: number;
  totalOptimizedMonthlyCost: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  savingsPercentage: number;
  savingsByLever: SavingsByLever;
  workloads: readonly WorkloadCostBreakdown[];
}

export interface CreatePublicReportResponse {
  ok: true;
  slug: string;
  reportUrl: string;
  ogImageUrl: string;
  report: PublicReportData;
}

export interface GetPublicReportResponse {
  ok: true;
  report: PublicReportData;
  reportUrl: string;
  ogImageUrl: string;
}

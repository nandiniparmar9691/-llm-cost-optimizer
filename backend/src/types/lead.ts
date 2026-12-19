export type SpendBand =
  | "under-500"
  | "500-2000"
  | "2000-10000"
  | "10000-50000"
  | "over-50000";

export interface LeadSubmissionInput {
  email: string;
  companyName: string | null;
  role: string | null;
  monthlyLlmSpendBand: SpendBand | null;
  monthlySavings: number;
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  reportUrl: string | null;
  isPriceWatch: boolean;
}

export interface LeadInsertResult {
  status: "inserted" | "duplicate";
  id: string | null;
  createdAt: string | null;
}

export interface LeadSubmitResponse {
  ok: true;
  leadId: string | null;
  duplicate: boolean;
  emailSent: boolean;
  message: string;
}

export interface EmailSendResult {
  sent: boolean;
  reason: string | null;
}

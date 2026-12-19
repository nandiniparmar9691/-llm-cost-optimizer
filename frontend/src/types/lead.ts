export type SpendBand =
  | "under-500"
  | "500-2000"
  | "2000-10000"
  | "10000-50000"
  | "over-50000";

export interface SpendBandOption {
  value: SpendBand;
  label: string;
}

export const SPEND_BAND_OPTIONS: readonly SpendBandOption[] = [
  { value: "under-500", label: "Under $500 / month" },
  { value: "500-2000", label: "$500 – $2,000 / month" },
  { value: "2000-10000", label: "$2,000 – $10,000 / month" },
  { value: "10000-50000", label: "$10,000 – $50,000 / month" },
  { value: "over-50000", label: "Over $50,000 / month" },
];

export interface LeadSubmitPayload {
  email: string;
  companyName?: string;
  role?: string;
  monthlyLlmSpendBand?: SpendBand | "";
  monthlySavings: number;
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  reportUrl?: string;
  isPriceWatch?: boolean;
}

export interface LeadSubmitResponse {
  ok: true;
  leadId: string | null;
  duplicate: boolean;
  emailSent: boolean;
  message: string;
}

export interface LeadErrorResponse {
  ok?: false;
  code?: string;
  error?: string;
}

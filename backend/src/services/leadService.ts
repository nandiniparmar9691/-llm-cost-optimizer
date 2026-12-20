import { getSupabaseClient } from "../config/supabase.ts";
import { EmailService, emailService as defaultEmailService } from "./emailService.ts";
import type {
  LeadInsertResult,
  LeadSubmissionInput,
  LeadSubmitResponse,
  SpendBand,
} from "../types/lead.ts";

const VALID_SPEND_BANDS: readonly SpendBand[] = [
  "under-500",
  "500-2000",
  "2000-10000",
  "10000-50000",
  "over-50000",
];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_COMPANY_LENGTH = 120;
const MAX_ROLE_LENGTH = 80;
const MAX_URL_LENGTH = 500;
const MAX_CURRENCY_AMOUNT = 1_000_000_000;

export class LeadValidationError extends Error {
  readonly statusCode = 400;
  readonly code = "INVALID_LEAD_INPUT";

  constructor(message: string) {
    super(message);
  }
}

export class LeadStorageError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(
    message = "Unable to save your report details right now. Please try again shortly.",
    statusCode = 503,
    code = "LEAD_STORAGE_FAILED"
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface LeadRepository {
  insertLead(lead: LeadSubmissionInput): Promise<LeadInsertResult>;
}

function sanitizeOptionalText(
  value: unknown,
  fieldLabel: string,
  maxLength: number
): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== "string") {
    throw new LeadValidationError(`${fieldLabel} must be text.`);
  }
  // Strip ASCII control characters and normalize extra whitespace
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  if (cleaned === "") {
    return null;
  }
  if (cleaned.length > maxLength) {
    throw new LeadValidationError(
      `${fieldLabel} must be ${maxLength} characters or fewer.`
    );
  }
  return cleaned;
}

function parseSpendNumber(value: unknown, fieldLabel: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new LeadValidationError(`${fieldLabel} must be a valid number.`);
  }
  if (value < 0 || value > MAX_CURRENCY_AMOUNT) {
    throw new LeadValidationError(
      `${fieldLabel} must be between 0 and ${MAX_CURRENCY_AMOUNT.toLocaleString("en-US")}.`
    );
  }
  return Math.round(value * 100) / 100;
}

function parseOptionalSpendBand(value: unknown): SpendBand | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (
    typeof value !== "string" ||
    !(VALID_SPEND_BANDS as readonly string[]).includes(value.trim())
  ) {
    throw new LeadValidationError("Please choose a valid monthly LLM spend band.");
  }
  return value.trim() as SpendBand;
}

function parseOptionalReportUrl(value: unknown): string | null {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  if (typeof value !== "string") {
    throw new LeadValidationError("Report URL must be a valid URL string.");
  }
  const trimmed = value.trim();
  if (trimmed.length > MAX_URL_LENGTH) {
    throw new LeadValidationError(
      `Report URL must be ${MAX_URL_LENGTH} characters or fewer.`
    );
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new LeadValidationError("Report URL must use http or https.");
    }
    return parsed.toString();
  } catch (error) {
    if (error instanceof LeadValidationError) throw error;
    throw new LeadValidationError("Report URL is not a valid URL.");
  }
}

export function validateAndNormalizeLeadInput(
  rawBody: unknown
): LeadSubmissionInput {
  if (typeof rawBody !== "object" || rawBody === null || Array.isArray(rawBody)) {
    throw new LeadValidationError("Request body must be a JSON object.");
  }

  const body = rawBody as Record<string, unknown>;

  if (typeof body.email !== "string" || body.email.trim() === "") {
    throw new LeadValidationError("Please enter your email address.");
  }
  const normalizedEmail = body.email
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .toLowerCase();

  if (
    normalizedEmail.length > MAX_EMAIL_LENGTH ||
    !EMAIL_REGEX.test(normalizedEmail)
  ) {
    throw new LeadValidationError("Please enter a valid email address.");
  }

  const companyName = sanitizeOptionalText(
    body.companyName,
    "Company name",
    MAX_COMPANY_LENGTH
  );
  const role = sanitizeOptionalText(body.role, "Role", MAX_ROLE_LENGTH);
  const monthlyLlmSpendBand = parseOptionalSpendBand(body.monthlyLlmSpendBand);
  const monthlySavings = parseSpendNumber(
    body.monthlySavings,
    "Monthly savings"
  );
  const currentMonthlySpend = parseSpendNumber(
    body.currentMonthlySpend,
    "Current monthly spend"
  );
  const optimizedMonthlySpend = parseSpendNumber(
    body.optimizedMonthlySpend,
    "Optimized monthly spend"
  );
  const reportUrl = parseOptionalReportUrl(body.reportUrl);
  const isPriceWatch = body.isPriceWatch === true;

  return {
    email: normalizedEmail,
    companyName,
    role,
    monthlyLlmSpendBand,
    monthlySavings,
    currentMonthlySpend,
    optimizedMonthlySpend,
    reportUrl,
    isPriceWatch,
  };
}

export class SupabaseLeadRepository implements LeadRepository {
  async insertLead(lead: LeadSubmissionInput): Promise<LeadInsertResult> {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("leads")
      .insert({
        email: lead.email,
        company_name: lead.companyName,
        role: lead.role,
        monthly_llm_spend_band: lead.monthlyLlmSpendBand,
        monthly_savings: lead.monthlySavings,
        current_monthly_spend: lead.currentMonthlySpend,
        optimized_monthly_spend: lead.optimizedMonthlySpend,
        report_url: lead.reportUrl,
        is_price_watch: lead.isPriceWatch,
      })
      .select("id, created_at")
      .single();

    if (error) {
      if (error.code === "23505") {
        return {
          status: "duplicate",
          id: null,
          createdAt: null,
        };
      }
      console.error(
        `[LeadRepository] Supabase insert failed (code: ${error.code ?? "unknown"}).`
      );
      throw new LeadStorageError();
    }

    const row = data as { id?: unknown; created_at?: unknown } | null;
    return {
      status: "inserted",
      id: typeof row?.id === "string" ? row.id : null,
      createdAt: typeof row?.created_at === "string" ? row.created_at : null,
    };
  }
}

export interface LeadServiceOptions {
  repository?: LeadRepository;
  emailService?: EmailService;
}

export class LeadService {
  private readonly repository: LeadRepository;
  private readonly emailService: EmailService;

  constructor(options: LeadServiceOptions = {}) {
    this.repository = options.repository ?? new SupabaseLeadRepository();
    this.emailService = options.emailService ?? defaultEmailService;
  }

  async submitLead(rawBody: unknown): Promise<LeadSubmitResponse> {
    const normalizedLead = validateAndNormalizeLeadInput(rawBody);
    const insertResult = await this.repository.insertLead(normalizedLead);

    if (insertResult.status === "duplicate") {
      return {
        ok: true,
        leadId: null,
        duplicate: true,
        emailSent: false,
        message:
          "You are already registered with this email address. Your existing record has been preserved.",
      };
    }

    const emailResult = await this.emailService.sendLeadConfirmationEmail(
      normalizedLead
    );

    const message = emailResult.sent
      ? normalizedLead.isPriceWatch
        ? "Saved! Check your email for price-drop alert confirmation."
        : "Saved! Check your email for your optimization summary."
      : "Your details were saved successfully, though confirmation email delivery is temporarily unavailable.";

    return {
      ok: true,
      leadId: insertResult.id,
      duplicate: false,
      emailSent: emailResult.sent,
      message,
    };
  }
}

export const leadService = new LeadService();

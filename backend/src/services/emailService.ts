import "../config/env.ts";
import type { EmailSendResult, LeadSubmissionInput } from "../types/lead.ts";

export type EmailFetchLike = (
  input: string,
  init?: RequestInit
) => Promise<Response>;

export interface EmailServiceOptions {
  apiKey?: string;
  fromEmail?: string;
  frontendOrigin?: string;
  fetchImpl?: EmailFetchLike;
  timeoutMs?: number;
}

const RESEND_ENDPOINT = "https://api.resend.com/emails";
const DEFAULT_EMAIL_TIMEOUT_MS = 8_000;

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveReportLink(reportUrl: string | null): string | null {
  if (!reportUrl) {
    return null;
  }
  try {
    const parsed = new URL(reportUrl);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // Ignore invalid report URLs
  }
  return null;
}

export function buildLeadEmailContent(
  lead: LeadSubmissionInput,
  _frontendOrigin: string
): { subject: string; html: string; text: string } {
  const annualSavings = lead.monthlySavings * 12;
  const reportLink = resolveReportLink(lead.reportUrl);
  const greeting = lead.companyName
    ? `Hi ${lead.companyName} team,`
    : "Hi there,";

  const subject = lead.isPriceWatch
    ? "Price-Drop Alerts Enabled — Meterline LLM Cost Optimizer"
    : `Your LLM Cost Optimization Report (${formatUsd(lead.monthlySavings)}/mo Potential Savings)`;

  const introText = lead.isPriceWatch
    ? "Your stack is already cost-efficient. We saved your request so you can receive alerts when LLM provider prices drop for your stack."
    : "Here is a summary of your deterministic LLM Cost Optimizer report for Meterline.";

  const reportHtmlBlock = reportLink
    ? `<p style="margin:24px 0;"><a href="${escapeHtml(reportLink)}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;font-size:14px;">View Your Optimization Report</a></p>`
    : "";

  const reportTextLine = reportLink
    ? `\nView your optimization report: ${reportLink}\n`
    : "";

  const optionalMetaParts: string[] = [];
  if (lead.companyName) {
    optionalMetaParts.push(`Company: ${lead.companyName}`);
  }
  if (lead.role) {
    optionalMetaParts.push(`Role: ${lead.role}`);
  }
  if (lead.monthlyLlmSpendBand) {
    optionalMetaParts.push(`Reported spend band: ${lead.monthlyLlmSpendBand}`);
  }

  const optionalMetaHtml =
    optionalMetaParts.length > 0
      ? `<p style="margin:16px 0 0;color:#6b7280;font-size:12px;">${optionalMetaParts.map(escapeHtml).join(" &middot; ")}</p>`
      : "";

  const html = `<!doctype html>
<html lang="en">
  <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f9fafb;padding:24px;color:#111827;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:28px;">
      <p style="margin:0 0 8px;font-size:12px;font-weight:600;color:#4f46e5;text-transform:uppercase;letter-spacing:0.05em;">Meterline LLM Cost Optimizer</p>
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">${escapeHtml(subject)}</h1>
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">${escapeHtml(greeting)}</p>
      <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#374151;">${escapeHtml(introText)}</p>

      <table style="width:100%;border-collapse:collapse;background:#f3f4f6;border-radius:8px;overflow:hidden;">
        <tr>
          <td style="padding:12px 16px;font-size:13px;color:#4b5563;border-bottom:1px solid #e5e7eb;">Current Monthly Spend</td>
          <td style="padding:12px 16px;font-size:14px;font-weight:700;text-align:right;border-bottom:1px solid #e5e7eb;">${escapeHtml(formatUsd(lead.currentMonthlySpend))}/mo</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;font-size:13px;color:#4b5563;border-bottom:1px solid #e5e7eb;">Optimized Monthly Spend</td>
          <td style="padding:12px 16px;font-size:14px;font-weight:700;color:#065f46;text-align:right;border-bottom:1px solid #e5e7eb;">${escapeHtml(formatUsd(lead.optimizedMonthlySpend))}/mo</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;font-size:13px;color:#4b5563;border-bottom:1px solid #e5e7eb;">Estimated Monthly Savings</td>
          <td style="padding:12px 16px;font-size:14px;font-weight:700;color:#065f46;text-align:right;border-bottom:1px solid #e5e7eb;">${escapeHtml(formatUsd(lead.monthlySavings))}/mo</td>
        </tr>
        <tr>
          <td style="padding:12px 16px;font-size:13px;color:#4b5563;">Projected Annual Savings</td>
          <td style="padding:12px 16px;font-size:14px;font-weight:700;color:#4f46e5;text-align:right;">${escapeHtml(formatUsd(annualSavings))}/yr</td>
        </tr>
      </table>

      ${reportHtmlBlock}
      ${optionalMetaHtml}
      <p style="margin:24px 0 0;font-size:12px;color:#6b7280;line-height:1.5;">All figures are calculated deterministically from published LLM provider rate cards without double-counting.</p>
    </div>
  </body>
</html>`;

  const text = `${greeting}

${introText}

Current Monthly Spend: ${formatUsd(lead.currentMonthlySpend)}/mo
Optimized Monthly Spend: ${formatUsd(lead.optimizedMonthlySpend)}/mo
Estimated Monthly Savings: ${formatUsd(lead.monthlySavings)}/mo
Projected Annual Savings: ${formatUsd(annualSavings)}/yr
${reportTextLine}
${optionalMetaParts.length > 0 ? optionalMetaParts.join(" | ") + "\n" : ""}`;

  return { subject, html, text };
}

export class EmailService {
  private readonly apiKey: string | undefined;
  private readonly fromEmail: string | undefined;
  private readonly frontendOrigin: string | undefined;
  private readonly fetchImpl: EmailFetchLike;
  private readonly timeoutMs: number;

  constructor(options: EmailServiceOptions = {}) {
    this.apiKey = options.apiKey;
    this.fromEmail = options.fromEmail;
    this.frontendOrigin = options.frontendOrigin;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? DEFAULT_EMAIL_TIMEOUT_MS;
  }

  async sendLeadConfirmationEmail(
    lead: LeadSubmissionInput
  ): Promise<EmailSendResult> {
    const apiKey = (this.apiKey ?? process.env.RESEND_API_KEY)?.trim() || "";
    const fromEmail =
      (this.fromEmail ?? process.env.RESEND_FROM_EMAIL)?.trim() || "";
    const frontendOrigin =
      (this.frontendOrigin ?? process.env.FRONTEND_ORIGIN)?.trim() ||
      "http://localhost:5173";

    if (!apiKey || !fromEmail) {
      console.warn(
        "[EmailService] Confirmation email skipped because Resend credentials are not configured."
      );
      return {
        sent: false,
        reason: "Confirmation email service is not configured.",
      };
    }

    const { subject, html, text } = buildLeadEmailContent(lead, frontendOrigin);

    try {
      const response = await this.fetchImpl(RESEND_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(this.timeoutMs),
        body: JSON.stringify({
          from: fromEmail,
          to: [lead.email],
          subject,
          html,
          text,
        }),
      });

      if (!response.ok) {
        let providerDetail = "";
        try {
          const errJson = (await response.json()) as {
            name?: unknown;
            message?: unknown;
          };
          const errName =
            typeof errJson.name === "string" ? errJson.name : "";
          const errMsg =
            typeof errJson.message === "string"
              ? errJson.message
                  .replace(/[^\s@]+@[^\s@]+\.[^\s@]{2,}/g, "[redacted]")
                  .slice(0, 160)
              : "";
          providerDetail = [errName, errMsg].filter(Boolean).join(": ");
        } catch {
          // Non-JSON error body; keep HTTP status log only
        }
        console.warn(
          `[EmailService] Resend API rejected email send with HTTP ${response.status}${providerDetail ? ` (${providerDetail})` : ""}.`
        );
        return {
          sent: false,
          reason: "Email provider could not deliver confirmation email.",
        };
      }

      return { sent: true, reason: null };
    } catch (error) {
      const detail =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError")
          ? "timeout"
          : "network failure";
      console.warn(`[EmailService] Resend email delivery failed (${detail}).`);
      return {
        sent: false,
        reason: "Email provider is temporarily unavailable.",
      };
    }
  }
}

export const emailService = new EmailService();

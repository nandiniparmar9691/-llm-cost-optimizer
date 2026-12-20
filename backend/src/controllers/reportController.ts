import type { Request, Response } from "express";
import { generateReportOgPng } from "../lib/ogImage.ts";
import {
  ReportService,
  ReportStorageError,
  ReportValidationError,
  reportService,
} from "../services/reportService.ts";
import type { PublicReportData } from "../types/report.ts";

function resolveFrontendOrigin(): string {
  const configured = process.env.FRONTEND_ORIGIN?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  return "http://localhost:5173";
}

function isPlaceholderOrigin(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes("your-backend.onrender.com") ||
    lower.includes("your-vercel-app") ||
    lower.includes("<")
  );
}

function resolveBackendPublicOrigin(req: Request): string {
  const configured = process.env.BACKEND_PUBLIC_URL?.trim();
  if (configured && !isPlaceholderOrigin(configured)) {
    return configured.replace(/\/+$/, "");
  }
  const host = req.get("host");
  if (host) {
    return `${req.protocol}://${host}`;
  }
  return `http://localhost:${process.env.PORT || 3001}`;
}

export function buildReportUrls(req: Request, slug: string): {
  reportUrl: string;
  ogImageUrl: string;
} {
  const frontendOrigin = resolveFrontendOrigin();
  const backendOrigin = resolveBackendPublicOrigin(req);
  return {
    reportUrl: `${frontendOrigin}/reports/${encodeURIComponent(slug)}`,
    ogImageUrl: `${backendOrigin}/api/reports/${encodeURIComponent(slug)}/og.png`,
  };
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function buildReportMetaTags(
  report: PublicReportData,
  urls: { reportUrl: string; ogImageUrl: string }
): string {
  const title = `Save ${formatUsd(report.totalMonthlySavings)}/mo (${report.savingsPercentage.toFixed(1)}%) — Meterline LLM Cost Optimizer`;
  const workloadLabel =
    report.workloads.length === 1 ? "1 workload" : `${report.workloads.length} workloads`;
  const description = `Deterministic LLM spend audit across ${workloadLabel}: reduce spend from ${formatUsd(report.totalCurrentMonthlyCost)}/mo to ${formatUsd(report.totalOptimizedMonthlyCost)}/mo (${formatUsd(report.totalAnnualSavings)}/yr potential savings).`;

  return [
    `<title>${escapeHtmlAttr(title)}</title>`,
    `<meta name="description" content="${escapeHtmlAttr(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`,
    `<meta property="og:description" content="${escapeHtmlAttr(description)}" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(urls.ogImageUrl)}" />`,
    `<meta property="og:image:type" content="image/png" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(urls.reportUrl)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(urls.ogImageUrl)}" />`,
  ].join("\n    ");
}

export function injectMetaIntoSpaHtml(
  templateHtml: string,
  metaTagsHtml: string
): string {
  const withoutExistingTitleOrDesc = templateHtml
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name="description"[\s\S]*?\/>/i, "");
  return withoutExistingTitleOrDesc.replace(
    "</head>",
    `    ${metaTagsHtml}\n  </head>`
  );
}

export function createReportController(
  service: ReportService = reportService
) {
  return {
    async createReport(req: Request, res: Response): Promise<void> {
      try {
        const report = await service.createPublicReport(req.body);
        const urls = buildReportUrls(req, report.slug);
        res.status(201).json({
          ok: true,
          slug: report.slug,
          reportUrl: urls.reportUrl,
          ogImageUrl: urls.ogImageUrl,
          report,
        });
      } catch (error) {
        if (error instanceof ReportValidationError) {
          res.status(error.statusCode).json({
            ok: false,
            code: error.code,
            error: error.message,
          });
          return;
        }
        if (error instanceof ReportStorageError) {
          res.status(error.statusCode).json({
            ok: false,
            code: error.code,
            error: error.message,
            ...(process.env.NODE_ENV !== "production" && error.devDetails
              ? { details: error.devDetails }
              : {}),
          });
          return;
        }
        res.status(500).json({
          ok: false,
          code: "INTERNAL_ERROR",
          error: "Unexpected error while saving shareable report.",
        });
      }
    },

    async getReport(req: Request, res: Response): Promise<void> {
      const slug = String(req.params.slug ?? "");
      try {
        const report = await service.getPublicReportBySlug(slug);
        if (!report) {
          res.status(404).json({
            ok: false,
            code: "REPORT_NOT_FOUND",
            error: "Shared report not found.",
          });
          return;
        }

        const urls = buildReportUrls(req, report.slug);
        res.json({
          ok: true,
          report,
          reportUrl: urls.reportUrl,
          ogImageUrl: urls.ogImageUrl,
        });
      } catch (error) {
        if (error instanceof ReportStorageError) {
          res.status(error.statusCode).json({
            ok: false,
            code: error.code,
            error: error.message,
            ...(process.env.NODE_ENV !== "production" && error.devDetails
              ? { details: error.devDetails }
              : {}),
          });
          return;
        }
        res.status(500).json({
          ok: false,
          code: "INTERNAL_ERROR",
          error: "Unable to load shared report right now.",
        });
      }
    },

    async getReportOgPng(req: Request, res: Response): Promise<void> {
      const slug = String(req.params.slug ?? "");
      try {
        const report = await service.getPublicReportBySlug(slug);
        if (!report) {
          res.status(404).send("Report not found");
          return;
        }

        const png = generateReportOgPng({
          totalCurrentMonthlyCost: report.totalCurrentMonthlyCost,
          totalOptimizedMonthlyCost: report.totalOptimizedMonthlyCost,
          totalMonthlySavings: report.totalMonthlySavings,
          totalAnnualSavings: report.totalAnnualSavings,
          savingsPercentage: report.savingsPercentage,
          workloadCount: report.workloads.length,
        });

        res.setHeader("Content-Type", "image/png");
        res.setHeader("Cache-Control", "public, max-age=3600");
        res.send(png);
      } catch {
        res.status(500).send("Unable to render Open Graph image");
      }
    },
  };
}

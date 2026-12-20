import "./config/env.ts";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express, { type Request, type RequestHandler, type Response } from "express";
import { getSupabaseClient } from "./config/supabase.ts";
import {
  buildReportMetaTags,
  buildReportUrls,
  injectMetaIntoSpaHtml,
} from "./controllers/reportController.ts";
import {
  IntakeServiceError,
  parseWorkloadDescription,
} from "./lib/llmClient.ts";
import {
  createConfiguredIntakeRateLimiter,
  createConfiguredLeadsRateLimiter,
} from "./middleware/rateLimit.ts";
import { createLeadRouter } from "./routes/leadRoutes.ts";
import { createPricingRouter } from "./routes/pricingRoutes.ts";
import { createReportRouter } from "./routes/reportRoutes.ts";
import { LeadService, leadService as defaultLeadService } from "./services/leadService.ts";
import {
  LlmBudgetService,
  llmBudgetService as defaultBudgetService,
} from "./services/llmBudgetService.ts";
import {
  PricingService,
  pricingService as defaultPricingService,
} from "./services/pricingService.ts";
import {
  ReportService,
  reportService as defaultReportService,
} from "./services/reportService.ts";

const MAX_DESCRIPTION_LENGTH = 2000;
const FRONTEND_DIST_DIR = fileURLToPath(
  new URL("../../frontend/dist", import.meta.url)
);
const FRONTEND_INDEX_HTML = fileURLToPath(
  new URL("../../frontend/dist/index.html", import.meta.url)
);

function parseTrustProxySetting(
  rawValue: string | undefined
): boolean | number | string {
  const trimmed = rawValue?.trim().toLowerCase();
  if (!trimmed || trimmed === "false" || trimmed === "0") {
    return false;
  }
  if (trimmed === "true") {
    return true;
  }
  const asNumber = Number(trimmed);
  if (Number.isInteger(asNumber) && asNumber >= 0) {
    return asNumber;
  }
  return rawValue!.trim();
}

export interface CreateAppOptions {
  pricingService?: PricingService;
  leadService?: LeadService;
  budgetService?: LlmBudgetService;
  reportService?: ReportService;
  intakeRateLimiter?: RequestHandler;
  leadsRateLimiter?: RequestHandler;
  reportCreateRateLimiter?: RequestHandler;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();

  app.set("trust proxy", parseTrustProxySetting(process.env.TRUST_PROXY));

  const allowedOrigin = (
    process.env.FRONTEND_ORIGIN?.trim() || "http://localhost:5173"
  ).replace(/\/+$/, "");
  const activePricingService =
    options.pricingService ?? defaultPricingService;
  const activeLeadService = options.leadService ?? defaultLeadService;
  const activeBudgetService = options.budgetService ?? defaultBudgetService;
  const activeReportService = options.reportService ?? defaultReportService;
  const intakeRateLimiter =
    options.intakeRateLimiter ?? createConfiguredIntakeRateLimiter();
  const leadsRateLimiter =
    options.leadsRateLimiter ?? createConfiguredLeadsRateLimiter();

  app.use(cors({ origin: allowedOrigin }));
  app.use(express.json({ limit: "32kb" }));

  // Backend health check
  app.get("/api/health", (_req: Request, res: Response) => {
    const aiConfigured = Boolean(
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.OPENAI_API_KEY?.trim()
    );
    const emailConfigured = Boolean(
      process.env.RESEND_API_KEY?.trim() &&
      process.env.RESEND_FROM_EMAIL?.trim()
    );

    res.json({
      ok: true,
      aiConfigured,
      emailConfigured,
    });
  });

  // Dynamic pricing API
  app.use("/api/pricing", createPricingRouter(activePricingService));

  // Lead capture & transactional email API (IP rate-limited)
  app.use(
    "/api/leads",
    createLeadRouter({
      leadService: activeLeadService,
      rateLimiter: leadsRateLimiter,
    })
  );

  // Shareable public reports API & dynamic OG PNG
  app.use(
    "/api/reports",
    createReportRouter({
      reportService: activeReportService,
      ...(options.reportCreateRateLimiter
        ? { createRateLimiter: options.reportCreateRateLimiter }
        : {}),
    })
  );

  // Plain-English AI Intake API (IP rate-limited + $5/day Gemini spending cap)
  app.post(
    "/api/intake/parse",
    intakeRateLimiter,
    async (req: Request, res: Response) => {
      const body = req.body as { description?: unknown } | undefined;

      const description =
        typeof body?.description === "string" ? body.description.trim() : "";

      if (description.length < 10) {
        res.status(400).json({
          code: "INVALID_INPUT",
          error:
            "Please enter at least 10 characters describing your AI workload.",
          fallbackToManual: true,
        });
        return;
      }

      if (description.length > MAX_DESCRIPTION_LENGTH) {
        res.status(400).json({
          code: "INPUT_TOO_LONG",
          error: `Description must be ${MAX_DESCRIPTION_LENGTH} characters or fewer.`,
          fallbackToManual: true,
        });
        return;
      }

      try {
        const result = await parseWorkloadDescription(description, {
          budgetService: activeBudgetService,
        });
        res.json(result);
      } catch (error) {
        if (error instanceof IntakeServiceError) {
          res.status(error.statusCode).json({
            code: error.code,
            error: error.message,
            fallbackToManual: true,
          });
          return;
        }

        res.status(500).json({
          code: "INTERNAL_ERROR",
          error:
            "Unexpected error while parsing workload. Please use the manual form.",
          fallbackToManual: true,
        });
      }
    }
  );

  // Crawler-compatible HTML metadata endpoint for shared public reports (/reports/:slug)
  app.get("/reports/:slug", async (req: Request, res: Response) => {
    const slug = String(req.params.slug ?? "");
    try {
      const report = await activeReportService.getPublicReportBySlug(slug);
      if (!report) {
        res.status(404).type("html").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Report Not Found — Meterline LLM Cost Optimizer</title>
  </head>
  <body>
    <main style="font-family:sans-serif;max-width:560px;margin:48px auto;padding:24px;">
      <h1>Shared Report Not Found</h1>
      <p>This optimization report link does not exist or is invalid.</p>
      <a href="${allowedOrigin}/calculator">Run a new LLM cost audit</a>
    </main>
  </body>
</html>`);
        return;
      }

      const urls = buildReportUrls(req, report.slug);
      const metaTagsHtml = buildReportMetaTags(report, urls);

      if (existsSync(FRONTEND_INDEX_HTML)) {
        const templateHtml = readFileSync(FRONTEND_INDEX_HTML, "utf8");
        res.type("html").send(injectMetaIntoSpaHtml(templateHtml, metaTagsHtml));
        return;
      }

      const safeRedirectUrl = JSON.stringify(urls.reportUrl);
      res.type("html").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${metaTagsHtml}
  </head>
  <body style="font-family:sans-serif;max-width:600px;margin:48px auto;padding:24px;">
    <h1>Meterline LLM Cost Optimization Report</h1>
    <p>Estimated monthly savings: $${report.totalMonthlySavings.toFixed(2)}/mo (${report.savingsPercentage.toFixed(1)}% reduction).</p>
    <p><a href="${urls.reportUrl}">Open interactive report</a></p>
    <script>
      if (!/bot|crawler|spider|facebookexternalhit|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot/i.test(navigator.userAgent || "")) {
        window.location.replace(${safeRedirectUrl});
      }
    </script>
  </body>
</html>`);
    } catch {
      res.status(500).type("text").send("Unable to load shared report.");
    }
  });

  if (existsSync(FRONTEND_DIST_DIR)) {
    app.use(express.static(FRONTEND_DIST_DIR));
    if (existsSync(FRONTEND_INDEX_HTML)) {
      app.get(["/", "/calculator", "/results"], (_req: Request, res: Response) => {
        res.sendFile(FRONTEND_INDEX_HTML);
      });
    }
  }

  return app;
}

const isMainModule =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isMainModule) {
  getSupabaseClient();
  const port = Number(process.env.PORT || 3001);

  const app = createApp();

  void defaultPricingService.getPricing();
  defaultPricingService.startPeriodicRefresh();

  app.listen(port, "0.0.0.0", () => {
    console.log(`Backend listening on http://0.0.0.0:${port}`);
  });
}

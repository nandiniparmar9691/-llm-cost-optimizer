import "./config/env.ts";
import cors from "cors";
import express, { type Request, type RequestHandler, type Response } from "express";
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
import { LeadService, leadService as defaultLeadService } from "./services/leadService.ts";
import {
  LlmBudgetService,
  llmBudgetService as defaultBudgetService,
} from "./services/llmBudgetService.ts";
import {
  PricingService,
  pricingService as defaultPricingService,
} from "./services/pricingService.ts";

const MAX_DESCRIPTION_LENGTH = 2000;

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
  intakeRateLimiter?: RequestHandler;
  leadsRateLimiter?: RequestHandler;
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();

  app.set("trust proxy", parseTrustProxySetting(process.env.TRUST_PROXY));

  const allowedOrigin =
    process.env.FRONTEND_ORIGIN?.trim() || "http://localhost:5173";
  const activePricingService =
    options.pricingService ?? defaultPricingService;
  const activeLeadService = options.leadService ?? defaultLeadService;
  const activeBudgetService = options.budgetService ?? defaultBudgetService;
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

    res.json({
      ok: true,
      aiConfigured,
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

  return app;
}

const isMainModule =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/"));

if (isMainModule) {
  const port = Number(process.env.PORT || 3001);

  const app = createApp();

  void defaultPricingService.getPricing();
  defaultPricingService.startPeriodicRefresh();

  app.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}`);
  });
}

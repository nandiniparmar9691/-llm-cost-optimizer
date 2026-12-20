import { Router, type RequestHandler } from "express";
import { createReportController } from "../controllers/reportController.ts";
import { createRateLimiter } from "../middleware/rateLimit.ts";
import { ReportService, reportService } from "../services/reportService.ts";

export interface CreateReportRouterOptions {
  reportService?: ReportService;
  createRateLimiter?: RequestHandler;
}

export function createReportRouter(
  options: CreateReportRouterOptions = {}
): Router {
  const router = Router();
  const limiter =
    options.createRateLimiter ??
    createRateLimiter({
      windowMs: 900_000,
      maxRequests: 30,
      message:
        "Too many report creation requests from your IP address. Please wait a few minutes.",
    });

  const controller = createReportController(
    options.reportService ?? reportService
  );

  router.post("/", limiter, controller.createReport);
  router.get("/:slug/og.png", controller.getReportOgPng);
  router.get("/:slug", controller.getReport);

  return router;
}
